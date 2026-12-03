import React, { useState, useEffect } from 'react';

export function AdminForgotPasswordBox({ apiRequest, onBackToLogin }) {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [devCode, setDevCode] = useState('');

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await apiRequest('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setMsg(res.message || 'Reset code sent.');
      if (res.dev_reset_code) setDevCode(res.dev_reset_code);
      setStep(2);
    } catch (error) {
      setErr(error.message || 'Could not request reset code.');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await apiRequest('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, code, new_password: newPassword }),
      });
      setMsg(res.message || 'Password reset successfully.');
      setTimeout(() => onBackToLogin?.(), 1500);
    } catch (error) {
      setErr(error.message || 'Invalid code or password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h5 className="fw-bold mb-2">Reset Admin / Staff Password</h5>
      <p className="small text-muted mb-3">
        Enter your authorized staff email to receive a 6-digit password reset code.
      </p>
      {err && <div className="alert alert-danger py-2 small">{err}</div>}
      {msg && <div className="alert alert-success py-2 small">{msg}</div>}
      {devCode && (
        <div className="alert alert-info py-2 small">
          <strong>Local Dev Mode (SMTP not configured):</strong> Your reset code is <code>{devCode}</code>
        </div>
      )}

      {step === 1 ? (
        <form onSubmit={handleRequestCode}>
          <div className="gwe-admin-field">
            <label>Staff Email Address</label>
            <input
              type="email"
              required
              placeholder="worker@globalweighing.co.zm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button type="submit" className="gwe-solid-btn primary w-100 mt-2" disabled={busy}>
            {busy ? 'Sending Code...' : 'Send 6-Digit Reset Code'}
          </button>
        </form>
      ) : (
        <form onSubmit={handleReset}>
          <div className="gwe-admin-field">
            <label>6-Digit Reset Code</label>
            <input
              type="text"
              required
              maxLength={6}
              placeholder="123456"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <div className="gwe-admin-field">
            <label>New Password (min 8 characters)</label>
            <input
              type="password"
              required
              minLength={8}
              placeholder="Enter new strong password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="gwe-solid-btn primary w-100 mt-2" disabled={busy}>
            {busy ? 'Updating Password...' : 'Confirm Password Reset'}
          </button>
        </form>
      )}

      <div className="mt-3 text-center">
        <button type="button" className="btn btn-link btn-sm text-decoration-none" onClick={onBackToLogin}>
          &larr; Back to Sign In
        </button>
      </div>
    </div>
  );
}

export function AdminSmtpSettingsPanel({ apiRequest, showNotice, settingsData, loadAllAdminData }) {
  const existing = settingsData?.settings?.email_smtp || {};
  const [form, setForm] = useState({
    smtp_host: existing.smtp_host || 'mail.globalweighingzm.com',
    smtp_port: existing.smtp_port || 465,
    smtp_user: existing.smtp_user || 'sales@globalweighingzm.com',
    smtp_password: '',
    smtp_from_email: existing.smtp_from_email || 'sales@globalweighingzm.com',
    smtp_from_name: existing.smtp_from_name || 'Global Weighing Equipments Ltd',
    auto_send_order_email: existing.auto_send_order_email !== false,
    auto_send_receipt_email: existing.auto_send_receipt_email !== false,
    security_smtp_host: existing.security_smtp_host || 'mail.globalweighingzm.com',
    security_smtp_port: existing.security_smtp_port || 465,
    security_smtp_user: existing.security_smtp_user || 'security@globalweighingzm.com',
    security_smtp_password: '',
    security_from_email: existing.security_from_email || 'security@globalweighingzm.com',
    security_from_name: existing.security_from_name || 'Global Weighing Security',
  });
  const [testEmail, setTestEmail] = useState('');
  const [logs, setLogs] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadLogs = () => {
    apiRequest('/email-logs')
      .then((res) => setLogs(Array.isArray(res) ? res : []))
      .catch(() => {});
  };

  useEffect(() => {
    loadLogs();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = { ...form };
      if (!payload.smtp_password && existing.smtp_password && existing.smtp_password !== '<REDACTED>') {
        payload.smtp_password = existing.smtp_password;
      }
      if (!payload.security_smtp_password && existing.security_smtp_password && existing.security_smtp_password !== '<REDACTED>') {
        payload.security_smtp_password = existing.security_smtp_password;
      }
      await apiRequest('/settings', {
        method: 'POST',
        body: JSON.stringify({ setting_key: 'email_smtp', setting_value: payload }),
      });
      showNotice('SMTP & automated order receipt email settings saved', { category: 'updated' });
      loadAllAdminData?.();
    } catch (err) {
      showNotice(err.message || 'Could not save SMTP settings', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async (channel = 'sales') => {
    setBusy(true);
    try {
      const res = await apiRequest('/settings/test-email', {
        method: 'POST',
        body: JSON.stringify({ to_email: testEmail, channel }),
      });
      if (res.sent) {
        showNotice(`Test email sent via SMTP (${res.mode})`, { category: 'updated' });
      } else {
        showNotice(`Email logged (${res.mode}): ${res.error || 'Configure SMTP credentials to send live.'}`, 'warning');
      }
      loadLogs();
    } catch (err) {
      showNotice(err.message || 'Test email failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="gwe-flat-box mt-3">
      <h6 className="fw-bold mb-1">Outbound Email (SMTP), Order Numbers, Receipts &amp; Password Resets</h6>
      <p className="small text-muted mb-3">
        Automatically emails customers their <strong>Order Number</strong>, <strong>Tracking Number</strong>, and{' '}
        <strong>Official Payment Receipt</strong>, and delivers <strong>Staff Password Reset Codes</strong>.
      </p>
      <form onSubmit={handleSave}>
        <div className="row g-2 mb-3">
          <div className="col-md-4">
            <label className="small fw-bold d-block mb-1">SMTP Host</label>
            <input
              type="text"
              className="gwe-flat-input w-100"
              placeholder="smtp.gmail.com or mail.globalweighing.co.zm"
              value={form.smtp_host}
              onChange={(e) => setForm({ ...form, smtp_host: e.target.value })}
            />
          </div>
          <div className="col-md-2">
            <label className="small fw-bold d-block mb-1">SMTP Port</label>
            <input
              type="number"
              className="gwe-flat-input w-100"
              value={form.smtp_port}
              onChange={(e) => setForm({ ...form, smtp_port: Number(e.target.value) || 587 })}
            />
          </div>
          <div className="col-md-3">
            <label className="small fw-bold d-block mb-1">SMTP Username</label>
            <input
              type="text"
              className="gwe-flat-input w-100"
              value={form.smtp_user}
              onChange={(e) => setForm({ ...form, smtp_user: e.target.value })}
            />
          </div>
          <div className="col-md-3">
            <label className="small fw-bold d-block mb-1">SMTP Password / App Key</label>
            <input
              type="password"
              className="gwe-flat-input w-100"
              placeholder={existing.smtp_password ? 'Saved (enter to replace)' : 'Enter SMTP password'}
              value={form.smtp_password}
              onChange={(e) => setForm({ ...form, smtp_password: e.target.value })}
            />
          </div>
          <div className="col-md-4">
            <label className="small fw-bold d-block mb-1">From Email</label>
            <input
              type="email"
              className="gwe-flat-input w-100"
              value={form.smtp_from_email}
              onChange={(e) => setForm({ ...form, smtp_from_email: e.target.value })}
            />
          </div>
          <div className="col-md-4">
            <label className="small fw-bold d-block mb-1">Sender Name</label>
            <input
              type="text"
              className="gwe-flat-input w-100"
              value={form.smtp_from_name}
              onChange={(e) => setForm({ ...form, smtp_from_name: e.target.value })}
            />
          </div>
          <div className="col-md-4 d-flex flex-column justify-content-center gap-1 pt-2">
            <label className="small d-flex align-items-center gap-2">
              <input
                type="checkbox"
                checked={form.auto_send_order_email}
                onChange={(e) => setForm({ ...form, auto_send_order_email: e.target.checked })}
              />
              Auto-email Order # &amp; Tracking on Checkout
            </label>
            <label className="small d-flex align-items-center gap-2">
              <input
                type="checkbox"
                checked={form.auto_send_receipt_email}
                onChange={(e) => setForm({ ...form, auto_send_receipt_email: e.target.checked })}
              />
              Auto-email Official Receipt when Paid
            </label>
          </div>
        </div>

        <div className="mt-3 pt-3 border-top">
          <h6 className="fw-bold mb-1">Separate Security Email (Admin &amp; Worker Password Resets)</h6>
          <p className="small text-muted mb-2">
            Used exclusively for staff password reset codes so sales/order emails stay separate.
          </p>
          <div className="row g-2 mb-3">
            <div className="col-md-4">
              <label className="small fw-bold d-block mb-1">Security SMTP Host</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                value={form.security_smtp_host}
                onChange={(e) => setForm({ ...form, security_smtp_host: e.target.value })}
              />
            </div>
            <div className="col-md-2">
              <label className="small fw-bold d-block mb-1">Port</label>
              <input
                type="number"
                className="gwe-flat-input w-100"
                value={form.security_smtp_port}
                onChange={(e) => setForm({ ...form, security_smtp_port: Number(e.target.value) || 465 })}
              />
            </div>
            <div className="col-md-3">
              <label className="small fw-bold d-block mb-1">Security Username</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                value={form.security_smtp_user}
                onChange={(e) => setForm({ ...form, security_smtp_user: e.target.value })}
              />
            </div>
            <div className="col-md-3">
              <label className="small fw-bold d-block mb-1">Security Password</label>
              <input
                type="password"
                className="gwe-flat-input w-100"
                placeholder={existing.security_smtp_password ? 'Saved (enter to replace)' : 'Enter security email password'}
                value={form.security_smtp_password}
                onChange={(e) => setForm({ ...form, security_smtp_password: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="small fw-bold d-block mb-1">Security From Email</label>
              <input
                type="email"
                className="gwe-flat-input w-100"
                value={form.security_from_email}
                onChange={(e) => setForm({ ...form, security_from_email: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="small fw-bold d-block mb-1">Security Sender Name</label>
              <input
                type="text"
                className="gwe-flat-input w-100"
                value={form.security_from_name}
                onChange={(e) => setForm({ ...form, security_from_name: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2 mb-3">
          <button type="submit" className="gwe-solid-btn is-primary" disabled={busy}>
            <i className="fas fa-save"></i> Save Email Settings
          </button>
          <input
            type="email"
            className="gwe-flat-input"
            style={{ maxWidth: 240 }}
            placeholder="Test recipient email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
          />
          <button type="button" className="gwe-outline-btn" onClick={() => handleTest('sales')} disabled={busy}>
            <i className="fas fa-paper-plane"></i> Test Sales Email
          </button>
          <button type="button" className="gwe-outline-btn" onClick={() => handleTest('security')} disabled={busy}>
            <i className="fas fa-shield-alt"></i> Test Security Email
          </button>
        </div>
      </form>

      {logs.length > 0 && (
        <div className="table-responsive mt-2">
          <table className="gwe-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Recipient</th>
                <th>Category</th>
                <th>Ref</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.slice(0, 8).map((l) => (
                <tr key={l.id}>
                  <td className="small">{(l.created_at || '').slice(0, 19).replace('T', ' ')}</td>
                  <td className="small">{l.to_email}</td>
                  <td className="small"><code>{l.category}</code></td>
                  <td className="small">{l.reference}</td>
                  <td>
                    <span className={`badge ${l.status === 'sent' ? 'text-bg-success' : l.status === 'failed' ? 'text-bg-danger' : 'text-bg-warning'}`}>
                      {l.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AdminStaffPasswordModal({ staffUser, apiRequest, showNotice, onClose }) {
  const [mode, setMode] = useState('direct');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  if (!staffUser) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest(`/staff/${staffUser.id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ mode, new_password: newPassword }),
      });
      if (mode === 'email_code') {
        showNotice(
          res.dev_reset_code
            ? `Reset code generated (Dev): ${res.dev_reset_code}`
            : `Password reset code emailed to ${staffUser.email}`,
          { category: 'updated' }
        );
      } else {
        showNotice(`Password updated for ${staffUser.full_name}`, { category: 'updated' });
      }
      onClose();
    } catch (err) {
      showNotice(err.message || 'Password reset failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="gw-modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="gwe-admin-modal" style={{ maxWidth: 460 }}>
        <div className="gwe-panel-header mb-3">
          <div>
            <h5 className="mb-0">Reset Staff Password</h5>
            <small className="text-muted">{staffUser.full_name} ({staffUser.email})</small>
          </div>
          <button type="button" className="gwe-action-btn" onClick={onClose}>&times;</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="small fw-bold d-block mb-1">Reset Method</label>
            <select className="gwe-flat-input w-100" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="direct">Set New Password Directly</option>
              <option value="email_code">Email 6-Digit Reset Code to Worker</option>
            </select>
          </div>
          {mode === 'direct' && (
            <div className="mb-3">
              <label className="small fw-bold d-block mb-1">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                className="gwe-flat-input w-100"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          )}
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="gwe-outline-btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="gwe-solid-btn is-primary" disabled={busy}>
              {busy ? 'Processing...' : mode === 'email_code' ? 'Send Reset Code' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AdminAcceptInviteBox({ inviteToken, apiRequest, onAccepted, onBackToLogin }) {
  const [inviteInfo, setInviteInfo] = useState(null);
  const [checking, setChecking] = useState(true);
  const [err, setErr] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('+260 ');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setChecking(true);
    setErr('');
    apiRequest(`/auth/invite/${encodeURIComponent(inviteToken)}`)
      .then((res) => {
        if (active) setInviteInfo(res);
      })
      .catch((error) => {
        if (active) setErr(error.message || 'This invitation link is invalid or expired.');
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [inviteToken, apiRequest]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirmPw) {
      setErr('Passwords do not match.');
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const res = await apiRequest('/auth/accept-invite', {
        method: 'POST',
        body: JSON.stringify({
          token: inviteToken,
          full_name: fullName,
          phone,
          password,
        }),
      });
      onAccepted?.(res);
    } catch (error) {
      setErr(error.message || 'Could not complete account setup.');
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return <div className="py-4 text-center small text-muted">Verifying your staff invitation...</div>;
  }

  if (!inviteInfo || !inviteInfo.valid) {
    return (
      <div>
        <div className="alert alert-danger py-2 small">{err || 'Invitation link is invalid or expired.'}</div>
        <button type="button" className="gwe-solid-btn primary w-100 mt-2" onClick={onBackToLogin}>
          Go to Admin Sign In
        </button>
      </div>
    );
  }

  return (
    <div>
      <h5 className="fw-bold mb-1">Complete Your Staff Account</h5>
      <p className="small text-muted mb-3">
        Invited by <strong>{inviteInfo.invited_by}</strong> to join your assigned team.
      </p>

      <div className="p-2 rounded border mb-3 small" style={{ background: 'rgba(220,38,38,0.06)' }}>
        <div><strong>Email:</strong> {inviteInfo.email}</div>
        <div><strong>Assigned Role:</strong> <span className="text-danger fw-bold">{inviteInfo.role_name}</span></div>
        <div><strong>Branch:</strong> {inviteInfo.branch}</div>
        {inviteInfo.role_description && <div className="text-muted mt-1">{inviteInfo.role_description}</div>}
      </div>

      {err && <div className="alert alert-danger py-2 small">{err}</div>}

      <form onSubmit={handleSubmit}>
        <div className="gwe-admin-field">
          <label>Your Full Name *</label>
          <input
            type="text"
            required
            placeholder="e.g. Chanda Mwansa"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </div>
        <div className="gwe-admin-field">
          <label>Phone Number (Optional)</label>
          <input
            type="text"
            placeholder="+260 97..."
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>
        <div className="gwe-admin-field">
          <label>Create Password (min 8 characters) *</label>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Enter strong password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div className="gwe-admin-field">
          <label>Confirm Password *</label>
          <input
            type="password"
            required
            minLength={8}
            placeholder="Repeat your password"
            value={confirmPw}
            onChange={(e) => setConfirmPw(e.target.value)}
          />
        </div>
        <button type="submit" className="gwe-solid-btn primary w-100 mt-2" disabled={busy}>
          {busy ? 'Creating Account...' : 'Create My Account & Sign In'}
        </button>
      </form>

      <div className="mt-3 text-center">
        <button type="button" className="btn btn-link btn-sm text-decoration-none" onClick={onBackToLogin}>
          Already have an account? Sign In
        </button>
      </div>
    </div>
  );
}

export function AdminStaffInvitePanel({ roles = [], apiRequest, showNotice, confirmAction }) {
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState(() => {
    const nonAdmin = roles.find((r) => !(r.permissions || []).includes('*'));
    return nonAdmin ? nonAdmin.id : (roles[0]?.id || 3);
  });
  const [branch, setBranch] = useState('Lusaka HQ');
  const [invites, setInvites] = useState([]);
  const [busy, setBusy] = useState(false);

  const loadInvites = useCallbackLoad(apiRequest, setInvites);

  useEffect(() => {
    loadInvites();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInvite = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await apiRequest('/staff/invite', {
        method: 'POST',
        body: JSON.stringify({ email, role_id: Number(roleId), branch }),
      });
      const mailOk = res.email_result?.sent;
      showNotice(
        mailOk
          ? `Invitation emailed to ${email}`
          : `Invite created for ${email} (copy link below if SMTP is offline)`,
        { category: 'created' }
      );
      setEmail('');
      loadInvites();
    } catch (err) {
      showNotice(err.message || 'Could not send invite', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async (inv) => {
    try {
      const res = await apiRequest(`/staff/invitations/${inv.id}/resend`, { method: 'POST' });
      showNotice(
        res.email_result?.sent ? `Resent invite to ${inv.email}` : `Invite link refreshed for ${inv.email}`,
        { category: 'updated' }
      );
      loadInvites();
    } catch (err) {
      showNotice(err.message || 'Resend failed', 'error');
    }
  };

  const handleRevoke = async (inv) => {
    const ok = confirmAction ? await confirmAction(`Revoke pending invite for "${inv.email}"?`) : true;
    if (!ok) return;
    await apiRequest(`/staff/invitations/${inv.id}`, { method: 'DELETE' });
    showNotice(`Revoked invite for ${inv.email}`, { category: 'deleted' });
    loadInvites();
  };

  const copyLink = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      showNotice('Invite link copied to clipboard', { category: 'updated' });
    } catch {
      showNotice(url, 'info');
    }
  };

  return (
    <div className="gwe-flat-box mb-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <div>
          <h6 className="fw-bold mb-0">Invite Worker via Email (Delegated Role Onboarding)</h6>
          <small className="text-muted">
            Assign a department role and email a link. The worker enters their own name &amp; password to activate their scoped account.
          </small>
        </div>
      </div>

      <form onSubmit={handleInvite} className="row g-2 align-items-end mb-3">
        <div className="col-md-4">
          <label className="small fw-bold d-block mb-1">Worker Email *</label>
          <input
            type="email"
            required
            className="gwe-flat-input w-100"
            placeholder="worker@globalweighingzm.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="col-md-4">
          <label className="small fw-bold d-block mb-1">Assign Department Role *</label>
          <select
            className="gwe-flat-input w-100"
            value={roleId}
            onChange={(e) => setRoleId(Number(e.target.value))}
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div className="col-md-2">
          <label className="small fw-bold d-block mb-1">Branch</label>
          <input
            type="text"
            className="gwe-flat-input w-100"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
          />
        </div>
        <div className="col-md-2">
          <button type="submit" className="gwe-solid-btn is-primary w-100" disabled={busy}>
            <i className="fas fa-paper-plane me-1"></i> {busy ? 'Sending...' : 'Send Invite'}
          </button>
        </div>
      </form>

      {invites.length > 0 && (
        <div className="table-responsive">
          <table className="gwe-table">
            <thead>
              <tr>
                <th>Invited Email</th>
                <th>Assigned Role</th>
                <th>Branch</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {invites.slice(0, 10).map((inv) => (
                <tr key={inv.id}>
                  <td className="small"><strong>{inv.email}</strong></td>
                  <td className="small">{inv.role_name}</td>
                  <td className="small">{inv.branch}</td>
                  <td>
                    <span className={`badge ${inv.status === 'accepted' ? 'text-bg-success' : inv.status === 'pending' ? 'text-bg-warning' : 'text-bg-secondary'}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="text-end">
                    {inv.status === 'pending' && (
                      <div className="d-inline-flex gap-1">
                        <button type="button" className="gwe-action-btn" onClick={() => copyLink(inv.invite_url)} title="Copy Invite Link">
                          <i className="fas fa-link"></i> Copy Link
                        </button>
                        <button type="button" className="gwe-action-btn" onClick={() => handleResend(inv)}>
                          Resend
                        </button>
                        <button type="button" className="gwe-action-btn text-danger" onClick={() => handleRevoke(inv)}>
                          Revoke
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function useCallbackLoad(apiRequest, setInvites) {
  return () => {
    apiRequest('/staff/invitations')
      .then((res) => setInvites(Array.isArray(res) ? res : []))
      .catch(() => {});
  };
}
