import { useEffect, useState } from 'react';
import { Download, KeyRound, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';

interface AdminOverview {
  stats: {
    totalUsers: number;
    totalExecutions: number;
    failedExecutions: number;
    totalProjects: number;
    totalExperiments: number;
    totalApiCalls: number;
  };
  users: Array<{ id: string; email: string; name: string; role: 'user' | 'admin'; plan: 'free' | 'pro' | 'team'; created_at: string }>;
  recentExecutions: Array<{ id: string; language: string; exit_code: number; runtime_ms: number; provider: string; created_at: string }>;
  auditLogs: Array<{ id: string; action: string; target: string; created_at: string }>;
  featureFlags: Array<{ key: string; enabled: number; description: string }>;
  systemHealth: { uptimeSeconds: number; memoryMb: number; nodeVersion: string };
}

export function SettingsAndAdminView() {
  const { user, hasAdmin, adminPasscodeConfigured, refreshStatus, logout, setAuthModalOpen } = useAuth();
  const [tab, setTab] = useState<'account' | 'plans' | 'admin'>('account');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [adminData, setAdminData] = useState<AdminOverview | null>(null);

  const loadAdmin = async () => {
    if (!user || user.role !== 'admin') return;
    const res = await fetch('/api/admin/overview', { credentials: 'include' });
    if (res.ok) setAdminData(await res.json());
  };

  useEffect(() => {
    if (tab === 'admin' && user?.role === 'admin') loadAdmin();
  }, [tab, user]);

  const handleChangePassword = async () => {
    setError('');
    setMsg('');
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || 'Failed to update password');
    else {
      setMsg('Password updated with Argon2id.');
      setCurrentPassword('');
      setNewPassword('');
    }
  };

  const handleClaimAdmin = async () => {
    setError('');
    const res = await fetch('/api/auth/claim-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
      body: JSON.stringify({ passcode: adminPasscode }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || 'Admin claim failed');
    else {
      setMsg('Administrator role verified.');
      refreshStatus();
    }
  };

  const handleExportData = async () => {
    const res = await fetch('/api/account/export', { credentials: 'include' });
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'developers_katta_account_export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteAccount = async () => {
    const res = await fetch('/api/account', {
      method: 'DELETE',
      headers: { 'X-Requested-With': 'DevelopersKatta' },
      credentials: 'include',
    });
    if (res.ok) {
      setConfirmDelete(false);
      await logout();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] w-fit">
        {(
          [
            { id: 'account', label: 'Security & Privacy' },
            { id: 'plans', label: 'Workspace Plans' },
            { id: 'admin', label: 'Admin Console' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg ${
              tab === t.id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs text-emerald-300">{msg}</div>}
      {error && <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300">{error}</div>}

      {tab === 'account' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {!user ? (
            <div className="lg:col-span-2 p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
              <h3 className="text-sm font-semibold">Sign in to manage account security and data export</h3>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 text-white"
              >
                Sign In / Register
              </button>
            </div>
          ) : (
            <>
              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <KeyRound className="w-4 h-4 text-violet-400" />
                  Argon2id Password Rotation
                </div>
                <input
                  type="password"
                  placeholder="Current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#0B0F19]"
                />
                <input
                  type="password"
                  placeholder="New password (min 8 chars)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-700 bg-[#0B0F19]"
                />
                <button
                  type="button"
                  onClick={handleChangePassword}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white"
                >
                  Update Password
                </button>
              </div>

              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-4">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Shield className="w-4 h-4 text-blue-400" />
                  Privacy, Export & Account Deletion
                </div>
                <p className="text-xs text-slate-400">
                  Signed in as <strong>{user.email}</strong> · Role: <strong>{user.role}</strong> · Plan: <strong>{user.plan}</strong>
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExportData}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-700 hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export All My Data (.json)
                  </button>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-rose-500/40 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete Account
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleDeleteAccount}
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white"
                    >
                      Confirm Permanent Account Deletion
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'plans' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200">
            Subscription tiers define workspace entitlements. External payment checkout requires connecting a verified payment gateway (such as Stripe) and is intentionally disabled here.
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                name: 'Free',
                audience: 'For individual learners & students',
                limits: ['7 local sandbox languages', '45 runs / min rate limit', 'Up to 10 saved projects', 'All 15 learning roadmaps'],
              },
              {
                name: 'Pro',
                audience: 'For professional full-stack & ML engineers',
                limits: ['Judge0 24+ language bridge', 'Extended ML experiment logs', 'Unlimited project snapshots', 'Priority AI toolkit quota'],
              },
              {
                name: 'Team',
                audience: 'For engineering squads & bootcamps',
                limits: ['Shared project workspaces', 'Centralized RBAC administration', 'Audit log retention', 'Dedicated sandbox runners'],
              },
            ].map((tier) => (
              <div key={tier.name} className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111827] space-y-3">
                <div>
                  <h3 className="text-base font-bold">{tier.name}</h3>
                  <p className="text-xs text-slate-400">{tier.audience}</p>
                </div>
                <ul className="space-y-2 text-xs text-slate-300 pt-2 border-t border-slate-800">
                  {tier.limits.map((l) => (
                    <li key={l}>· {l}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'admin' && (
        <div className="space-y-4">
          {!user ? (
            <div className="p-6 rounded-xl border border-slate-800 bg-[#111827] text-xs">
              Sign in to access administrator controls.
            </div>
          ) : user.role !== 'admin' ? (
            <div className="p-5 rounded-xl border border-slate-800 bg-[#111827] space-y-3 max-w-md">
              <h3 className="text-sm font-semibold">Administrator Access Verification</h3>
              <p className="text-xs text-slate-400">
                {adminPasscodeConfigured
                  ? 'Enter the server ADMIN_PASSCODE to elevate this account.'
                  : hasAdmin
                  ? 'An administrator already exists for this workspace. Contact them to grant admin permissions.'
                  : 'No administrator is registered yet. Claim initial administrator ownership below.'}
              </p>
              {(adminPasscodeConfigured || !hasAdmin) && (
                <div className="flex gap-2">
                  {adminPasscodeConfigured && (
                    <input
                      type="password"
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      placeholder="ADMIN_PASSCODE"
                      className="flex-1 px-3 py-1.5 text-xs rounded border border-slate-700 bg-[#0B0F19]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={handleClaimAdmin}
                    className="px-4 py-1.5 text-xs font-semibold rounded bg-violet-600 text-white"
                  >
                    Claim Admin
                  </button>
                </div>
              )}
            </div>
          ) : adminData ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                {[
                  { label: 'Users', val: adminData.stats.totalUsers },
                  { label: 'Executions', val: adminData.stats.totalExecutions },
                  { label: 'Failed Runs', val: adminData.stats.failedExecutions },
                  { label: 'Projects', val: adminData.stats.totalProjects },
                  { label: 'ML Runs', val: adminData.stats.totalExperiments },
                  { label: 'Memory MB', val: adminData.systemHealth.memoryMb },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-3.5 rounded-xl border border-slate-800 bg-[#111827]">
                    <div className="text-xs text-slate-400">{kpi.label}</div>
                    <div className="text-xl font-bold font-mono tabular-nums mt-1">{kpi.val}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-800 bg-[#111827] space-y-3">
                  <h3 className="text-sm font-semibold">User & Role Management</h3>
                  <div className="divide-y divide-slate-800 text-xs">
                    {adminData.users.map((u) => (
                      <div key={u.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{u.name}</div>
                          <div className="text-slate-500 truncate">{u.email}</div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={u.role}
                            onChange={async (e) => {
                              await fetch(`/api/admin/users/${u.id}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
                                credentials: 'include',
                                body: JSON.stringify({ role: e.target.value }),
                              });
                              loadAdmin();
                            }}
                            className="px-2 py-1 rounded border border-slate-700 bg-[#0B0F19]"
                          >
                            <option value="user">user</option>
                            <option value="admin">admin</option>
                          </select>
                          <select
                            value={u.plan}
                            onChange={async (e) => {
                              await fetch(`/api/admin/users/${u.id}`, {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
                                credentials: 'include',
                                body: JSON.stringify({ plan: e.target.value }),
                              });
                              loadAdmin();
                            }}
                            className="px-2 py-1 rounded border border-slate-700 bg-[#0B0F19]"
                          >
                            <option value="free">free</option>
                            <option value="pro">pro</option>
                            <option value="team">team</option>
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-800 bg-[#111827] space-y-3">
                  <h3 className="text-sm font-semibold">Feature Flags & Security Controls</h3>
                  <div className="space-y-2 text-xs">
                    {adminData.featureFlags.map((flag) => (
                      <label key={flag.key} className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-800 cursor-pointer">
                        <div>
                          <div className="font-mono font-medium">{flag.key}</div>
                          <div className="text-slate-500">{flag.description}</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={flag.enabled === 1}
                          onChange={async () => {
                            await fetch(`/api/admin/feature-flags/${flag.key}`, {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'DevelopersKatta' },
                              credentials: 'include',
                              body: JSON.stringify({ enabled: flag.enabled !== 1 }),
                            });
                            loadAdmin();
                          }}
                          className="w-4 h-4 accent-violet-600"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-[#111827] space-y-2">
                <h3 className="text-sm font-semibold">Audit Log Trail</h3>
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-800 text-xs font-mono">
                  {adminData.auditLogs.map((log) => (
                    <div key={log.id} className="py-1.5 flex items-center justify-between gap-4">
                      <span className="text-violet-300">{log.action}</span>
                      <span className="text-slate-400 truncate">{log.target}</span>
                      <span className="text-slate-500 shrink-0">{log.created_at.slice(0, 19)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
