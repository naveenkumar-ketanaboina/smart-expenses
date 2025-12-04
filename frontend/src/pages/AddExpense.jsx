import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { fetchGroupDetail } from "../api/groups";
import { addExpense } from "../api/expenses";
import { useAuth } from "../contexts/AuthContext";

export default function AddExpense() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [group, setGroup] = useState(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("other");
  const [date, setDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [paidById, setPaidById] = useState(null);

  const [splitType, setSplitType] = useState("equal"); // equal | percentage | custom
  const [splitShares, setSplitShares] = useState({}); // userId -> value
  const [error, setError] = useState("");

  useEffect(() => {
    fetchGroupDetail(id).then((data) => {
      setGroup(data);

      const ids = data.members.map((m) => m.user.id);
      setSelectedMembers(ids);

      const currentInGroup = data.members.find(
        (m) => m.user.id === user?.id
      );
      if (currentInGroup) {
        setPaidById(user.id);
      } else if (data.members.length > 0) {
        setPaidById(data.members[0].user.id);
      }

      const initialShares = {};
      ids.forEach((uid) => {
        initialShares[uid] = "";
      });
      setSplitShares(initialShares);
    });
  }, [id, user]);

  if (!group) return <p>Loading...</p>;

  const toggleMember = (userId) => {
    setSelectedMembers((prev) => {
      let updated;
      if (prev.includes(userId)) {
        updated = prev.filter((id) => id !== userId);
      } else {
        updated = [...prev, userId];
      }

      setSplitShares((prevShares) => {
        const copy = { ...prevShares };
        if (!updated.includes(userId)) {
          delete copy[userId];
        } else if (!copy[userId]) {
          copy[userId] = "";
        }
        return copy;
      });

      return updated;
    });
  };

  const handleSplitValueChange = (userId, value) => {
    setSplitShares((prev) => ({
      ...prev,
      [userId]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const totalAmount = parseFloat(amount || "0");
    if (!(description && totalAmount > 0)) {
      setError("Please enter a description and a valid amount.");
      return;
    }

    if (!paidById) {
      setError("Please select who paid for this expense.");
      return;
    }

    if (!selectedMembers.length) {
      setError("Select at least one member to split with.");
      return;
    }

    let payloadSplitShares = null;

    if (splitType === "percentage" || splitType === "custom") {
      payloadSplitShares = selectedMembers.map((uid) => ({
        user_id: uid,
        value: parseFloat(splitShares[uid] || "0"),
      }));
    }

    try {
      await addExpense(id, {
        description,
        amount: totalAmount,
        category,
        date,
        split_user_ids: selectedMembers,
        paid_by_user_id: paidById,
        split_type: splitType,
        split_shares: payloadSplitShares,
      });
      navigate(`/groups/${id}`);
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        (typeof err?.response?.data === "string"
          ? err.response.data
          : "Failed to save expense.");
      setError(msg);
    }
  };

  const isAdvancedSplit = splitType === "percentage" || splitType === "custom";

  return (
    <div style={{ maxWidth: 720, margin: "40px auto" }}>
      <div className="card">
        <div className="card-header">
          <div>
            <h3>Add expense</h3>
            <p className="text-muted">
              New expense for <strong>{group.name}</strong>
            </p>
          </div>
          <Link to={`/groups/${id}`}>
            <button className="secondary">Back to group</button>
          </Link>
        </div>

        <form onSubmit={handleSubmit} style={{ marginTop: "0.9rem" }}>
          <div className="form-field">
            <label className="form-label">Description</label>
            <input
              className="input"
              placeholder="e.g. Dinner at Barbeque Nation"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Amount</label>
            <input
              className="input"
              placeholder="0.00"
              type="number"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Category</label>
            <select
              className="input"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="food">Food</option>
              <option value="travel">Travel</option>
              <option value="utilities">Utilities</option>
              <option value="rent">Rent</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Paid by</label>
            <select
              className="input"
              value={paidById ?? ""}
              onChange={(e) => setPaidById(parseInt(e.target.value, 10))}
            >
              {group.members.map((m) => (
                <option key={m.id} value={m.user.id}>
                  {m.user.username}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label className="form-label">Split type</label>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button
                type="button"
                className={splitType === "equal" ? "" : "secondary"}
                onClick={() => setSplitType("equal")}
              >
                Equal
              </button>
              <button
                type="button"
                className={splitType === "percentage" ? "" : "secondary"}
                onClick={() => setSplitType("percentage")}
              >
                Percentage
              </button>
              <button
                type="button"
                className={splitType === "custom" ? "" : "secondary"}
                onClick={() => setSplitType("custom")}
              >
                Custom amount
              </button>
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Split with</label>
            <div className="checkbox-list">
              {group.members.map((m) => (
                <div
                  key={m.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    marginBottom: 4,
                    gap: 8,
                  }}
                >
                  <label style={{ flex: "0 0 160px" }}>
                    <input
                      type="checkbox"
                      style={{ marginRight: 6 }}
                      checked={selectedMembers.includes(m.user.id)}
                      onChange={() => toggleMember(m.user.id)}
                    />
                    {m.user.username}
                  </label>

                  {isAdvancedSplit && selectedMembers.includes(m.user.id) && (
                    <input
                      className="input"
                      style={{ maxWidth: 120 }}
                      type="number"
                      step="0.01"
                      placeholder={
                        splitType === "percentage" ? "%" : "Amount"
                      }
                      value={splitShares[m.user.id] ?? ""}
                      onChange={(e) =>
                        handleSplitValueChange(m.user.id, e.target.value)
                      }
                    />
                  )}
                </div>
              ))}
            </div>
            {splitType === "percentage" && (
              <p className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>
                Enter percentages for selected members. They don&apos;t have to
                sum to exactly 100; the backend will normalize them.
              </p>
            )}
            {splitType === "custom" && (
              <p className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>
                Enter exact amounts for each member. The total must match the
                expense amount (within a few cents).
              </p>
            )}
          </div>

          <div className="form-field">
            <label className="form-label">Date</label>
            <input
              className="input"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          {error && (
            <p style={{ color: "#fb7185", fontSize: 12, marginTop: 4 }}>
              {error}
            </p>
          )}

          <button type="submit" style={{ marginTop: "0.8rem" }}>
            Save expense
          </button>
        </form>
      </div>
    </div>
  );
}
