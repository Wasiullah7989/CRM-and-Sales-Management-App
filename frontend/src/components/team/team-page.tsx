"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import { getUsers, type UserSummary } from "../../lib/leads";

type UserForm = Pick<UserSummary, "email" | "firstName" | "lastName" | "role">;

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function fullName(user: Pick<UserSummary, "firstName" | "lastName">) {
  return `${user.firstName} ${user.lastName}`;
}

export function TeamPage() {
  const [users, setUsers] = useState<UserSummary[]>([]);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pageError, setPageError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingUser, setEditingUser] = useState<UserSummary | null>(null);
  const [userForm, setUserForm] = useState<UserForm | null>(null);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [confirmingUser, setConfirmingUser] = useState<UserSummary | null>(
    null,
  );
  const [updatingUserId, setUpdatingUserId] = useState("");

  useEffect(() => {
    let active = true;

    async function loadTeam() {
      try {
        const user = await apiRequest<AuthUser>("/auth/me");
        if (!active) {
          return;
        }
        if (user.role !== "ADMIN") {
          setPageError("This page is available to administrators only.");
          return;
        }
        const team = await getUsers();
        if (active) {
          setCurrentUser(user);
          setUsers(team);
        }
      } catch (error) {
        if (active) {
          setPageError(getErrorMessage(error));
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadTeam();
    return () => {
      active = false;
    };
  }, []);

  function startEditing(user: UserSummary) {
    setEditingUser(user);
    setUserForm({
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    });
    setFormError("");
    setNotice("");
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingUser || !userForm) {
      return;
    }

    setFormError("");
    setIsSaving(true);
    try {
      const updatedUser = await apiRequest<UserSummary>(
        `/users/${editingUser.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(userForm),
        },
      );
      setUsers((currentUsers) =>
        currentUsers.map((user) =>
          user.id === updatedUser.id ? updatedUser : user,
        ),
      );
      setEditingUser(null);
      setUserForm(null);
      setNotice(`${fullName(updatedUser)}'s details were updated.`);
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  }

  async function updateActivation(user: UserSummary, isActive: boolean) {
    setPageError("");
    setNotice("");
    setUpdatingUserId(user.id);
    try {
      const updatedUser = await apiRequest<UserSummary>(
        `/users/${user.id}/activation`,
        {
          method: "PATCH",
          body: JSON.stringify({ isActive }),
        },
      );
      setUsers((currentUsers) =>
        currentUsers.map((item) =>
          item.id === updatedUser.id ? updatedUser : item,
        ),
      );
      setConfirmingUser(null);
      setNotice(
        `${fullName(updatedUser)} was ${isActive ? "reactivated" : "deactivated"}.`,
      );
    } catch (error) {
      setPageError(getErrorMessage(error));
    } finally {
      setUpdatingUserId("");
    }
  }

  const activeCount = users.filter((user) => user.isActive).length;
  const adminCount = users.filter((user) => user.role === "ADMIN").length;

  return (
    <div className="mx-auto max-w-7xl">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">
            Workspace settings
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Team
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Manage team access and account details. Deactivating an account
            prevents sign-in while preserving its CRM records.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
          <span className="font-semibold text-slate-900">{users.length}</span>{" "}
          {users.length === 1 ? "team member" : "team members"}
        </div>
      </header>

      {pageError && (
        <div
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {pageError}
        </div>
      )}
      {notice && (
        <div
          className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          {notice}
        </div>
      )}

      <section
        aria-label="Team overview"
        className="mb-6 grid gap-4 sm:grid-cols-3"
      >
        {[
          {
            label: "Total members",
            value: users.length,
            barClass: "bg-orange-400",
          },
          {
            label: "Active accounts",
            value: activeCount,
            barClass: "bg-emerald-400",
          },
          {
            label: "Administrators",
            value: adminCount,
            barClass: "bg-blue-400",
          },
        ].map((stat) => (
          <article
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            key={stat.label}
          >
            <p className="text-sm font-medium text-slate-500">{stat.label}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
              {isLoading ? "—" : stat.value}
            </p>
            <span
              aria-hidden="true"
              className={`mt-4 block h-1 w-12 rounded-full ${stat.barClass}`}
            />
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2 className="font-semibold text-slate-900">Team members</h2>
            <p className="mt-1 text-xs text-slate-500">
              Update account details or manage workspace access.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            Admin access
          </span>
        </div>

        {isLoading ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">
            Loading team members...
          </p>
        ) : users.length === 0 && !pageError ? (
          <p className="px-6 py-12 text-center text-sm text-slate-500">
            No team members found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3">Member</th>
                  <th className="px-6 py-3">Role</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((user) => {
                  const isCurrentUser = user.id === currentUser?.id;
                  return (
                    <tr className="hover:bg-slate-50/70" key={user.id}>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">
                            {user.firstName.charAt(0)}
                            {user.lastName.charAt(0)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-slate-900">
                              {fullName(user)}
                            </span>
                            <span className="block truncate text-xs text-slate-500">
                              {user.email}
                            </span>
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {user.role === "ADMIN"
                            ? "Administrator"
                            : "Sales representative"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-2 text-xs font-medium ${user.isActive ? "text-emerald-700" : "text-slate-500"}`}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${user.isActive ? "bg-emerald-500" : "bg-slate-400"}`}
                          />
                          {user.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            aria-label={`Edit ${fullName(user)}`}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700"
                            onClick={() => startEditing(user)}
                            type="button"
                          >
                            Edit
                          </button>
                          {user.isActive ? (
                            <button
                              aria-label={`Deactivate ${fullName(user)}`}
                              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40"
                              disabled={isCurrentUser}
                              onClick={() => {
                                setPageError("");
                                setConfirmingUser(user);
                              }}
                              title={
                                isCurrentUser
                                  ? "You cannot deactivate your own account."
                                  : undefined
                              }
                              type="button"
                            >
                              Deactivate
                            </button>
                          ) : (
                            <button
                              aria-label={`Reactivate ${fullName(user)}`}
                              className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                              disabled={updatingUserId === user.id}
                              onClick={() => void updateActivation(user, true)}
                              type="button"
                            >
                              {updatingUserId === user.id
                                ? "Updating..."
                                : "Reactivate"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingUser && userForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSaving) {
              setEditingUser(null);
              setUserForm(null);
            }
          }}
        >
          <section
            aria-labelledby="edit-member-heading"
            aria-modal="true"
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-orange-600">
                  Team member
                </p>
                <h2
                  className="mt-1 text-xl font-semibold text-slate-950"
                  id="edit-member-heading"
                >
                  Edit account
                </h2>
              </div>
              <button
                aria-label="Close edit form"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                disabled={isSaving}
                onClick={() => {
                  setEditingUser(null);
                  setUserForm(null);
                }}
                type="button"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>

            <form className="mt-6 space-y-4" onSubmit={handleSave}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  First name
                  <input
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                    maxLength={100}
                    onChange={(event) =>
                      setUserForm({
                        ...userForm,
                        firstName: event.target.value,
                      })
                    }
                    required
                    value={userForm.firstName}
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Last name
                  <input
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                    maxLength={100}
                    onChange={(event) =>
                      setUserForm({
                        ...userForm,
                        lastName: event.target.value,
                      })
                    }
                    required
                    value={userForm.lastName}
                  />
                </label>
              </div>
              <label className="block text-sm font-medium text-slate-700">
                Email address
                <input
                  autoComplete="email"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                  maxLength={320}
                  onChange={(event) =>
                    setUserForm({ ...userForm, email: event.target.value })
                  }
                  required
                  type="email"
                  value={userForm.email}
                />
              </label>
              <label className="block text-sm font-medium text-slate-700">
                Role
                <select
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-orange-400 focus:ring-4 focus:ring-orange-100 disabled:bg-slate-100"
                  disabled={editingUser.id === currentUser?.id}
                  onChange={(event) =>
                    setUserForm({
                      ...userForm,
                      role: event.target.value as UserSummary["role"],
                    })
                  }
                  value={userForm.role}
                >
                  <option value="SALES_REP">Sales representative</option>
                  <option value="ADMIN">Administrator</option>
                </select>
                {editingUser.id === currentUser?.id && (
                  <span className="mt-1 block text-xs text-slate-500">
                    Your own role cannot be changed here.
                  </span>
                )}
              </label>

              {formError && (
                <p
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
                  role="alert"
                >
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                  disabled={isSaving}
                  onClick={() => {
                    setEditingUser(null);
                    setUserForm(null);
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={isSaving}
                  type="submit"
                >
                  {isSaving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {confirmingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section
            aria-labelledby="deactivate-heading"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
            role="alertdialog"
          >
            <h2
              className="text-lg font-semibold text-slate-950"
              id="deactivate-heading"
            >
              Deactivate {fullName(confirmingUser)}?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              This account will no longer be able to sign in. Its assigned
              leads, deals, and tasks will remain in the CRM.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
                onClick={() => setConfirmingUser(null)}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={updatingUserId === confirmingUser.id}
                onClick={() => void updateActivation(confirmingUser, false)}
                type="button"
              >
                {updatingUserId === confirmingUser.id
                  ? "Deactivating..."
                  : "Deactivate account"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
