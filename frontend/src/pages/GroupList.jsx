import { useEffect, useState } from "react";
import { fetchGroups, createGroup } from "../api/groups";
import { Link } from "react-router-dom";

export default function GroupList() {
  const [groups, setGroups] = useState([]);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [membersText, setMembersText] = useState(""); // comma-separated usernames


  const loadGroups = async () => {
    const data = await fetchGroups();
    setGroups(data);
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
  
    // Convert "alice, bob, charlie" -> ["alice", "bob", "charlie"]
    const member_usernames = membersText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  
    await createGroup({
      name,
      description: desc,
      member_usernames,
    });
  
    setName("");
    setDesc("");
    setMembersText("");
    loadGroups();
  };
  

  return (
    <>
      <div className="card">
        <div className="card-header">
          <div>
            <h2>Your groups</h2>
            <p className="text-muted">
              Select a group to view expenses, balances, and analytics.
            </p>
          </div>
          <span className="badge">
            {groups.length} active {groups.length === 1 ? "group" : "groups"}
          </span>
        </div>

        <div className="group-grid">
          {groups.length === 0 ? (
            <p className="text-muted" style={{ marginTop: "0.6rem" }}>
              You don&apos;t have any groups yet. Create your first group
              below.
            </p>
          ) : (
            groups.map((g) => (
              <Link
                key={g.id}
                to={`/groups/${g.id}`}
                style={{ textDecoration: "none" }}
              >
                <div className="group-card">
                  <div className="group-card-title">{g.name}</div>
                  {g.description && (
                    <p className="group-card-desc text-muted">
                      {g.description}
                    </p>
                  )}
                  <p
                    style={{
                      fontSize: 11,
                      marginTop: 8,
                      color: "var(--text-muted)",
                    }}
                  >
                    Click to view details
                  </p>
                </div>
              </Link>
            ))
          )}
        </div>
      </div>

      <div className="card">
        <h3>Create a new group</h3>
        <p className="text-muted" style={{ marginBottom: "0.7rem" }}>
          Ideal for trips, flatmates, office lunches, and more.
        </p>
        <form onSubmit={handleCreate}>
          <div className="form-field">
            <label className="form-label">Group name</label>
            <input
              className="input"
              placeholder="e.g. Goa Trip, Flat 3B Roommates"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">Description (optional)</label>
            <textarea
              className="input"
              rows={3}
              placeholder="Add a short description so everyone knows what this group is for."
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />
          </div>

          <div className="form-field">
            <label className="form-label">
              Add members by username (comma separated)
            </label>
            <input
              className="input"
              placeholder="e.g. alice, bob, charlie"
              value={membersText}
              onChange={(e) => setMembersText(e.target.value)}
            />
            <p className="text-muted" style={{ fontSize: 11, marginTop: 4 }}>
              Users must already have an account and use the exact username.
            </p>
          </div>

          <button type="submit" style={{ marginTop: "0.3rem" }}>
            Create group
          </button>

        </form>
      </div>
    </>
  );
}
