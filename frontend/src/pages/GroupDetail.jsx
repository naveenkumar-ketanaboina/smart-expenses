import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { fetchGroupDetail, addGroupMember } from "../api/groups";
import { fetchGroupAnalytics } from "../api/analytics";
import { createSettlement } from "../api/settlements";
import { sendReminder } from "../api/notifications";
import GroupExpenseChart from "../components/GroupExpenseChart";
import GroupCategoryChart from "../components/GroupCategoryChart";
import GroupMonthlyChart from "../components/GroupMonthlyChart";
import { downloadGroupReport } from "../api/reports";

import { useAuth } from "../contexts/AuthContext";


export default function GroupDetail() {
  const { id } = useParams();
  const { user } = useAuth();

  const [group, setGroup] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  // Add-member state
  const [newMemberUsername, setNewMemberUsername] = useState("");
  const [addingMember, setAddingMember] = useState(false);
  const [memberError, setMemberError] = useState("");

  // Manual settlement state (right-card)
  const [fromMemberId, setFromMemberId] = useState("");
  const [toMemberId, setToMemberId] = useState("");
  const [settleAmount, setSettleAmount] = useState("");
  const [settleError, setSettleError] = useState("");
  const [settling, setSettling] = useState(false);

  // Auto-settle state
  const [autoSettleSummary, setAutoSettleSummary] = useState(null);
  const [autoSettleError, setAutoSettleError] = useState("");
  const [autoSettling, setAutoSettling] = useState(false);

  // Inline "Settle" popup (from balances list)
  const [inlineSettleOpen, setInlineSettleOpen] = useState(false);
  const [inlineSettleAmount, setInlineSettleAmount] = useState("");
  const [inlineSettleToUserId, setInlineSettleToUserId] = useState("");
  const [inlineSettleError, setInlineSettleError] = useState("");
  const [inlineSettling, setInlineSettling] = useState(false);

  const [reminderMessage, setReminderMessage] = useState("");


  const [reportMonth, setReportMonth] = useState("");
  const [reportError, setReportError] = useState("");
  const [downloadingReport, setDownloadingReport] = useState(false);

  const handleReminder = async (username, bal) => {
    if (!group || !user) return;
    // Find that member
    const member = group.members.find((m) => m.user.username === username);
    if (!member) return;
  
    const amount = Math.abs(bal);
  
    try {
      await sendReminder(id, {
        to_user_id: member.user.id,
        amount,
      });
      setReminderMessage(`Reminder sent to ${username} for $${amount.toFixed(2)}.`);
      setTimeout(() => setReminderMessage(""), 4000);
    } catch (err) {
      console.error(err);
      setReminderMessage("Failed to send reminder.");
      setTimeout(() => setReminderMessage(""), 4000);
    }
  };
  
  const load = async () => {
    const data = await fetchGroupDetail(id);
    setGroup(data);

    // Defaults for manual settlement dropdowns
    if (data.members.length >= 2) {
      const defaultFrom =
        data.members.find((m) => m.user.id === user?.id)?.user.id ||
        data.members[0].user.id;
      const defaultTo =
        data.members.find((m) => m.user.id !== defaultFrom)?.user.id ||
        data.members[1]?.user.id ||
        data.members[0].user.id;

      setFromMemberId(defaultFrom);
      setToMemberId(defaultTo);
    } else if (data.members.length === 1) {
      setFromMemberId(data.members[0].user.id);
      setToMemberId(data.members[0].user.id);
    }

    const an = await fetchGroupAnalytics(id);
    setAnalytics(an);
  };

  useEffect(() => {
    load();
  }, [id]);

  // Add member
  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!newMemberUsername.trim()) return;

    try {
      setAddingMember(true);
      setMemberError("");
      const members = await addGroupMember(id, newMemberUsername.trim());
      setGroup((prev) => (prev ? { ...prev, members } : prev));
      setNewMemberUsername("");
    } catch (err) {
      const data = err?.response?.data;
      const msg =
        data?.detail ||
        data?.username ||
        (typeof data === "string" ? data : "Failed to add member");
      setMemberError(msg);
    } finally {
      setAddingMember(false);
    }
  };


  const handleDownloadReport = async () => {
    if (!analytics) return;
    setReportError("");

    try {
      setDownloadingReport(true);
      const res = await downloadGroupReport(id, reportMonth || null);

      const blob = new Blob([res.data], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      const filename = reportMonth
        ? `group-${id}-report-${reportMonth}.csv`
        : `group-${id}-report.csv`;

      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      setReportError("Failed to download report.");
    } finally {
      setDownloadingReport(false);
    }
  };



  // Manual settlement (right card)
  const handleSettle = async (e) => {
    e.preventDefault();
    setSettleError("");

    if (!fromMemberId || !toMemberId) {
      setSettleError("Please select both From and To members.");
      return;
    }
    if (fromMemberId === toMemberId) {
      setSettleError("From and To cannot be the same member.");
      return;
    }

    const amt = parseFloat(settleAmount || "0");
    if (isNaN(amt) || amt <= 0) {
      setSettleError("Please enter a valid amount greater than zero.");
      return;
    }

    try {
      setSettling(true);
      const updatedGroup = await createSettlement(id, {
        from_user_id: fromMemberId,
        to_user_id: toMemberId,
        amount: amt,
      });

      setGroup(updatedGroup);
      setSettleAmount("");
    } catch (err) {
      const data = err?.response?.data;
      const msg =
        data?.detail ||
        (typeof data === "string" ? data : "Failed to record settlement");
      setSettleError(msg);
    } finally {
      setSettling(false);
    }
  };

  // Auto-settle like Splitwise (whole group)
  const handleAutoSettle = async () => {
    setAutoSettleError("");
    setAutoSettleSummary(null);

    try {
      setAutoSettling(true);
      const data = await autoSettle(id);

      if (data.group) {
        setGroup(data.group);
      }

      if (data.settlements && data.settlements.length > 0) {
        setAutoSettleSummary(data.settlements);
      } else if (data.detail) {
        setAutoSettleError(data.detail);
      }
    } catch (err) {
      const data = err?.response?.data;
      const msg =
        data?.detail ||
        (typeof data === "string" ? data : "Failed to auto-settle balances");
      setAutoSettleError(msg);
    } finally {
      setAutoSettling(false);
    }
  };

  // Inline settle: open popup when user clicks "Settle" next to their row
  const openInlineSettle = (balanceForUser) => {
    if (!user || !group) return;
    const absBal = Math.abs(balanceForUser);

    setInlineSettleAmount(absBal.toFixed(2));

    // Prefer a member who has a positive balance (creditor) as default "To"
    const creditors = Object.entries(group.balances)
      .filter(([uname, bal]) => bal > 0 && uname !== user.username);

    let defaultToId = "";
    if (creditors.length > 0) {
      const creditorUsername = creditors[0][0];
      const member = group.members.find(
        (m) => m.user.username === creditorUsername
      );
      if (member) defaultToId = member.user.id;
    }

    // Fallback: any other member
    if (!defaultToId) {
      const others = group.members.filter(
        (m) => m.user.username !== user.username
      );
      if (others.length > 0) {
        defaultToId = others[0].user.id;
      }
    }

    setInlineSettleToUserId(defaultToId);
    setInlineSettleError("");
    setInlineSettleOpen(true);
  };

  const handleInlineSettleSubmit = async (e) => {
    e.preventDefault();
    setInlineSettleError("");

    if (!user) {
      setInlineSettleError("You must be logged in to record a settlement.");
      return;
    }
    if (!inlineSettleToUserId) {
      setInlineSettleError("Please choose who you are settling with.");
      return;
    }

    const amt = parseFloat(inlineSettleAmount || "0");
    if (isNaN(amt) || amt <= 0) {
      setInlineSettleError("Please enter a valid amount greater than zero.");
      return;
    }

    try {
      setInlineSettling(true);
      const updatedGroup = await createSettlement(id, {
        from_user_id: user.id,
        to_user_id: inlineSettleToUserId,
        amount: amt,
      });

      setGroup(updatedGroup);
      setInlineSettleOpen(false);
      setInlineSettleAmount("");
    } catch (err) {
      const data = err?.response?.data;
      const msg =
        data?.detail ||
        (typeof data === "string"
          ? data
          : "Failed to record settlement from this balance row.");
      setInlineSettleError(msg);
    } finally {
      setInlineSettling(false);
    }
  };

  if (!group) return <p>Loading...</p>;

  const myBalance =
    user && group.balances[user.username] !== undefined
      ? group.balances[user.username]
      : null;

  return (
    <>
      <div className="card">
        <div className="card-header">
          <div>
            <h2>{group.name}</h2>
            {group.description && (
              <p className="text-muted">{group.description}</p>
            )}
          </div>
          <span className="badge">
            {group.members.length}{" "}
            {group.members.length === 1 ? "member" : "members"}
          </span>
        </div>
      </div>

      <div className="layout-two-column">
        {/* LEFT COLUMN */}
        <div>
          {/* Members card */}
          <div className="card">
            <h3>Members</h3>
            <p className="text-muted" style={{ marginBottom: "0.5rem" }}>
              Group participants and their roles.
            </p>

            <ul>
              {group.members.map((m) => (
                <li key={m.id}>
                  <strong>{m.user.username}</strong>{" "}
                  <span className="text-muted">
                    ({m.role === "owner" ? "Owner" : "Member"})
                  </span>
                </li>
              ))}
            </ul>

            <form
              onSubmit={handleAddMember}
              style={{ marginTop: "0.75rem" }}
            >
              <label className="form-label">
                Add member by username (owner only)
              </label>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <input
                  className="input"
                  placeholder="exact username"
                  value={newMemberUsername}
                  onChange={(e) => setNewMemberUsername(e.target.value)}
                />
                <button type="submit" disabled={addingMember}>
                  {addingMember ? "Adding..." : "Add"}
                </button>
              </div>
              {memberError && (
                <p
                  style={{
                    marginTop: "0.4rem",
                    fontSize: 12,
                    color: "#fb7185",
                  }}
                >
                  {memberError}
                </p>
              )}
              <p
                className="text-muted"
                style={{ fontSize: 11, marginTop: 4 }}
              >
                The user must already have an account and be using the exact
                username.
              </p>
            </form>
          </div>

          {/* Your personal position */}
          {user && myBalance !== null && (
            <div className="card">
              <h3>Your position</h3>
              {myBalance > 0 ? (
                <p className="text-positive">
                  You should receive ${myBalance.toFixed(2)} from this group.
                </p>
              ) : myBalance < 0 ? (
                <p className="text-negative">
                  You owe ${Math.abs(myBalance).toFixed(2)} in this group.
                </p>
              ) : (
                <p className="text-muted">
                  You are fully settled up in this group.
                </p>
              )}
            </div>
          )}

          {/* Net balances with inline settle button */}
          <div className="card">
            <h3>Net balances</h3>
            <p className="text-muted" style={{ marginBottom: "0.4rem" }}>
              Positive = should receive money, negative = owes money.
            </p>
            <ul>
              {Object.entries(group.balances).map(([username, bal]) => (
                <li key={username}>
                  <strong>{username}</strong>:{" "}
                  {bal > 0 ? (
                    <span className="text-positive">
                      should receive ${bal.toFixed(2)}
                    </span>
                  ) : bal < 0 ? (
                    <span className="text-negative">
                      owes ${Math.abs(bal).toFixed(2)}
                    </span>
                  ) : (
                    <span className="text-muted">settled up</span>
                  )}

                  {/* If this is YOU and you owe, show Settle */}
                  {user && username === user.username && bal < 0 && (
                    <button
                      type="button"
                      className="secondary"
                      style={{
                        marginLeft: "0.5rem",
                        padding: "0.15rem 0.6rem",
                        fontSize: "11px",
                      }}
                      onClick={() => openInlineSettle(bal)}
                    >
                      Settle
                    </button>
                  )}

                  {/* If this is someone else who owes, show Reminder */}
                  {user && username !== user.username && bal < 0 && (
                    <button
                      type="button"
                      className="secondary"
                      style={{
                        marginLeft: "0.5rem",
                        padding: "0.15rem 0.6rem",
                        fontSize: "11px",
                      }}
                      onClick={() => handleReminder(username, bal)}
                    >
                      Remind
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {reminderMessage && (
              <p
                style={{
                  marginTop: "0.4rem",
                  fontSize: 12,
                  color: "#e5e7eb",
                }}
              >
                {reminderMessage}
              </p>
            )}

            <ul>
              {Object.entries(group.balances).map(([username, bal]) => (
                <li key={username}>
                  <strong>{username}</strong>:{" "}
                  {bal > 0 ? (
                    <span className="text-positive">
                      should receive ${bal.toFixed(2)}
                    </span>
                  ) : bal < 0 ? (
                    <span className="text-negative">
                      owes ${Math.abs(bal).toFixed(2)}
                    </span>
                  ) : (
                    <span className="text-muted">settled up</span>
                  )}
                  {/* Show "Settle" button only for the logged-in user who owes money */}
                  {user &&
                    username === user.username &&
                    bal < 0 && (
                      <button
                        type="button"
                        className="secondary"
                        style={{
                          marginLeft: "0.5rem",
                          padding: "0.15rem 0.6rem",
                          fontSize: "11px",
                        }}
                        onClick={() => openInlineSettle(bal)}
                      >
                        Settle
                      </button>
                    )}
                </li>
              ))}
            </ul>
          </div>

          {/* Inline settle popup (per-row confirm with custom amount) */}
          {inlineSettleOpen && (
            <div className="card">
              <h3>Settle your balance</h3>
              <p className="text-muted" style={{ marginBottom: "0.4rem" }}>
                Enter how much you are paying now and who you are paying to.
                This will reduce your outstanding balance in this group.
              </p>
              <form onSubmit={handleInlineSettleSubmit}>
                <div className="form-field">
                  <label className="form-label">To (who you pay)</label>
                  <select
                    className="input"
                    value={inlineSettleToUserId}
                    onChange={(e) =>
                      setInlineSettleToUserId(
                        e.target.value ? parseInt(e.target.value, 10) : ""
                      )
                    }
                  >
                    <option value="">Select member</option>
                    {group.members
                      .filter((m) => m.user.id !== user?.id)
                      .map((m) => (
                        <option key={m.id} value={m.user.id}>
                          {m.user.username}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="form-field">
                  <label className="form-label">Amount to settle now</label>
                  <input
                    className="input"
                    type="number"
                    step="0.01"
                    value={inlineSettleAmount}
                    onChange={(e) =>
                      setInlineSettleAmount(e.target.value)
                    }
                  />
                  <p
                    className="text-muted"
                    style={{ fontSize: 11, marginTop: 4 }}
                  >
                    This can be the full remaining amount or any custom amount
                    you&apos;re paying right now.
                  </p>
                </div>

                {inlineSettleError && (
                  <p
                    style={{
                      marginTop: "0.2rem",
                      fontSize: 12,
                      color: "#fb7185",
                    }}
                  >
                    {inlineSettleError}
                  </p>
                )}

                <div
                  style={{
                    display: "flex",
                    gap: "0.6rem",
                    marginTop: "0.6rem",
                  }}
                >
                  <button type="submit" disabled={inlineSettling}>
                    {inlineSettling ? "Recording..." : "Confirm settlement"}
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setInlineSettleOpen(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Activity */}
          <div className="card">
            <div className="card-header">
              <h3>Activity</h3>
              <Link to={`/groups/${id}/add-expense`}>
                <button>+ Add expense</button>
              </Link>
            </div>

            {group.expenses.length === 0 && group.settlements.length === 0 ? (
              <p className="text-muted" style={{ marginTop: "0.4rem" }}>
                No activity yet. Add your first shared expense.
              </p>
            ) : (
              <>
                {/* Expenses */}
                {group.expenses.map((exp) => (
                  <div
                    key={`exp-${exp.id}`}
                    style={{
                      marginBottom: "0.75rem",
                      paddingBottom: "0.55rem",
                      borderBottom: "1px dashed rgba(148,163,184,0.4)",
                    }}
                  >
                    <strong>{exp.description}</strong> – ${exp.amount}
                    <br />
                    <small className="text-muted">
                      Expense · Paid by {exp.paid_by.username} on {exp.date} (
                      {exp.split_type})
                    </small>
                  </div>
                ))}

                {/* Settlements as transactions */}
                {group.settlements.map((s) => (
                  <div
                    key={`set-${s.id}`}
                    style={{
                      marginBottom: "0.75rem",
                      paddingBottom: "0.55rem",
                      borderBottom: "1px dashed rgba(148,163,184,0.25)",
                    }}
                  >
                    <strong>
                      {s.from_user.username} → {s.to_user.username}
                    </strong>{" "}
                    – ${s.amount}
                    <br />
                    <small className="text-muted">
                      Settlement · {new Date(s.settled_at).toLocaleString()}
                    </small>
                  </div>
                ))}
              </>
            )}
          </div>

        </div>

        {/* RIGHT COLUMN */}
        <div>
          {analytics && (
            <>
              <GroupExpenseChart byPayer={analytics.by_payer} />
              <GroupCategoryChart categoryTotals={analytics.category_totals} />
              <GroupMonthlyChart monthlyTotals={analytics.monthly_totals} />

              {/* Top categories summary */}
              {analytics.top_categories && analytics.top_categories.length > 0 && (
                <div className="card">
                  <h3>Top categories</h3>
                  <p className="text-muted" style={{ marginBottom: "0.4rem" }}>
                    Categories with highest total spending in this group.
                  </p>
                  <ul style={{ marginTop: 4 }}>
                    {analytics.top_categories.slice(0, 3).map((item, idx) => (
                      <li key={idx}>
                        <strong>{item.category}</strong>: $
                        {item.total.toFixed(2)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Simple summary report */}
              <div className="card">
                <h3>Spending summary</h3>
                {(() => {
                  const totalOverall = Object.values(
                    analytics.monthly_totals || {}
                  ).reduce((sum, v) => sum + v, 0);

                  const months = Object.keys(analytics.monthly_totals || {}).sort();
                  const latestMonthKey = months[months.length - 1];
                  const latestMonthTotal = latestMonthKey
                    ? analytics.monthly_totals[latestMonthKey]
                    : 0;

                  return (
                    <>
                      <p className="text-muted" style={{ marginBottom: 6 }}>
                        This is a quick “report” view summarizing group spending.
                      </p>
                      <p>
                        <strong>Total spent overall:</strong>{" "}
                        ${totalOverall.toFixed(2)}
                      </p>
                      {latestMonthKey && (
                        <p>
                          <strong>Latest month ({latestMonthKey}):</strong>{" "}
                          ${latestMonthTotal.toFixed(2)}
                        </p>
                      )}
                      {analytics.top_categories &&
                        analytics.top_categories.length > 0 && (
                          <p style={{ marginTop: 6 }}>
                            <strong>Top category:</strong>{" "}
                            {analytics.top_categories[0].category} ($
                            {analytics.top_categories[0].total.toFixed(2)})
                          </p>
                        )}

                      {/* Download CSV controls */}
                      <div
                        style={{
                          marginTop: 12,
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                          flexWrap: "wrap",
                        }}
                      >
                        <label
                          className="text-muted"
                          style={{ fontSize: 12, marginRight: 4 }}
                        >
                          Month:
                        </label>
                        <select
                          className="input"
                          style={{ maxWidth: 160 }}
                          value={reportMonth}
                          onChange={(e) => setReportMonth(e.target.value)}
                        >
                          <option value="">All months</option>
                          {months.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          className="secondary"
                          onClick={handleDownloadReport}
                          disabled={downloadingReport}
                        >
                          {downloadingReport ? "Downloading..." : "Download CSV report"}
                        </button>
                      </div>

                      {reportError && (
                        <p
                          style={{
                            marginTop: 4,
                            fontSize: 12,
                            color: "#fb7185",
                          }}
                        >
                          {reportError}
                        </p>
                      )}
                    </>
                  );
                })()}
              </div>

            </>
          )}
        </div>

      </div>
    </>
  );
}
