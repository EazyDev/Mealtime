'use client';

import { useState, useRef } from 'react';
import {
  Lock,
  Scale,
  Download,
  Upload,
  FileText,
  Settings as SettingsIcon,
  Check,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Types ───────────────────────────────────────────────────────────────────

interface StatusMessage {
  type: 'success' | 'error';
  text: string;
}

// ─── Section Card Wrapper ────────────────────────────────────────────────────

function SettingsCard({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ElementType;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-[#18181b] border border-[#27272a] rounded-lg p-4">
      <div className="flex items-center gap-2 mb-4">
        <Icon className="w-4 h-4 text-[#a1a1aa]" />
        <h2 className="text-sm font-semibold text-[#fafafa]">{title}</h2>
      </div>
      {children}
    </div>
  );
}

// ─── Page Component ──────────────────────────────────────────────────────────

export default function SettingsPage() {
  // PIN Change state
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [pinStatus, setPinStatus] = useState<StatusMessage | null>(null);
  const [pinLoading, setPinLoading] = useState(false);

  // Weight logging state
  const [weight, setWeight] = useState('');
  const [weightStatus, setWeightStatus] = useState<StatusMessage | null>(null);
  const [weightLoading, setWeightLoading] = useState(false);

  // Import/Export state
  const [importStatus, setImportStatus] = useState<StatusMessage | null>(null);
  const [importLoading, setImportLoading] = useState(false);
  const [renphoStatus, setRenphoStatus] = useState<StatusMessage | null>(null);
  const [renphoLoading, setRenphoLoading] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);

  // File input refs
  const csvFileRef = useRef<HTMLInputElement>(null);
  const renphoFileRef = useRef<HTMLInputElement>(null);

  // ─── PIN Change Handler ────────────────────────────────────────────────

  const handlePinChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinStatus(null);

    if (newPin !== confirmPin) {
      setPinStatus({ type: 'error', text: 'New PINs do not match.' });
      return;
    }

    if (newPin.length < 4) {
      setPinStatus({
        type: 'error',
        text: 'PIN must be at least 4 characters.',
      });
      return;
    }

    setPinLoading(true);
    try {
      const res = await fetch('/api/auth/change-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ old_pin: oldPin, new_pin: newPin }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to change PIN');
      }

      setPinStatus({ type: 'success', text: 'PIN changed successfully.' });
      setOldPin('');
      setNewPin('');
      setConfirmPin('');
    } catch (err) {
      setPinStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to change PIN',
      });
    } finally {
      setPinLoading(false);
    }
  };

  // ─── Weight Log Handler ────────────────────────────────────────────────

  const handleWeightLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setWeightStatus(null);

    const weightValue = parseFloat(weight);
    if (isNaN(weightValue) || weightValue <= 0) {
      setWeightStatus({ type: 'error', text: 'Enter a valid weight.' });
      return;
    }

    setWeightLoading(true);
    try {
      const res = await fetch('/api/health/metrics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metric_type: 'weight',
          value: weightValue,
          unit: 'kg',
          source: 'manual',
          date: new Date().toISOString().split('T')[0],
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to log weight');
      }

      setWeightStatus({
        type: 'success',
        text: `Logged ${weightValue} kg successfully.`,
      });
      setWeight('');
    } catch (err) {
      setWeightStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to log weight',
      });
    } finally {
      setWeightLoading(false);
    }
  };

  // ─── CSV Export Handler ────────────────────────────────────────────────

  const handleExport = async () => {
    setExportLoading(true);
    try {
      const res = await fetch('/api/workouts/export');
      if (!res.ok) throw new Error('Export failed');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `workouts-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setImportStatus({
        type: 'error',
        text: 'Failed to export workouts.',
      });
    } finally {
      setExportLoading(false);
    }
  };

  // ─── CSV Import Handler ────────────────────────────────────────────────

  const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportLoading(true);
    setImportStatus(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/workouts/import', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Import failed');
      }

      const errorMsg =
        data.errors && data.errors.length > 0
          ? ` (${data.errors.length} warnings)`
          : '';
      setImportStatus({
        type: 'success',
        text: `Imported ${data.imported} workout session${data.imported !== 1 ? 's' : ''}${errorMsg}.`,
      });
    } catch (err) {
      setImportStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Import failed',
      });
    } finally {
      setImportLoading(false);
      // Reset file input
      if (csvFileRef.current) csvFileRef.current.value = '';
    }
  };

  // ─── Renpho Import Handler ─────────────────────────────────────────────

  const handleRenphoImport = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRenphoLoading(true);
    setRenphoStatus(null);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('type', 'renpho');

      const res = await fetch('/api/health/import', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Import failed');
      }

      const errorMsg =
        data.errors && data.errors.length > 0
          ? ` (${data.errors.length} warnings)`
          : '';
      setRenphoStatus({
        type: 'success',
        text: `Imported ${data.imported} health metric${data.imported !== 1 ? 's' : ''}${errorMsg}.`,
      });
    } catch (err) {
      setRenphoStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Import failed',
      });
    } finally {
      setRenphoLoading(false);
      if (renphoFileRef.current) renphoFileRef.current.value = '';
    }
  };

  // ─── Status Message Component ──────────────────────────────────────────

  const StatusBanner = ({ status }: { status: StatusMessage | null }) => {
    if (!status) return null;
    return (
      <div
        className={cn(
          'flex items-start gap-2 p-2.5 rounded-md text-xs mt-3',
          status.type === 'success'
            ? 'bg-green-500/10 border border-green-500/20 text-green-400'
            : 'bg-red-500/10 border border-red-500/20 text-red-400'
        )}
      >
        {status.type === 'success' ? (
          <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        )}
        <span>{status.text}</span>
      </div>
    );
  };

  // ─── Render ────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-[#0a0a0a] pb-20">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-[#0a0a0a]/95 backdrop-blur-sm border-b border-[#27272a] px-4 py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-2">
          <SettingsIcon className="w-5 h-5 text-[#a1a1aa]" />
          <h1 className="text-xl font-bold text-[#fafafa]">Settings</h1>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
        {/* ── Profile: Change PIN ───────────────────────────────────────── */}
        <SettingsCard icon={Lock} title="Change PIN">
          <form onSubmit={handlePinChange} className="space-y-3">
            <div>
              <label className="text-xs text-[#a1a1aa] mb-1 block">
                Current PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={oldPin}
                onChange={(e) => setOldPin(e.target.value)}
                placeholder="Enter current PIN"
                className="w-full px-3 py-2.5 bg-[#27272a] border border-[#3f3f46] rounded-lg text-sm text-[#fafafa] placeholder:text-[#71717a] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40"
                required
              />
            </div>
            <div>
              <label className="text-xs text-[#a1a1aa] mb-1 block">
                New PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="Enter new PIN"
                className="w-full px-3 py-2.5 bg-[#27272a] border border-[#3f3f46] rounded-lg text-sm text-[#fafafa] placeholder:text-[#71717a] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40"
                required
              />
            </div>
            <div>
              <label className="text-xs text-[#a1a1aa] mb-1 block">
                Confirm New PIN
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Confirm new PIN"
                className="w-full px-3 py-2.5 bg-[#27272a] border border-[#3f3f46] rounded-lg text-sm text-[#fafafa] placeholder:text-[#71717a] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40"
                required
              />
            </div>
            <button
              type="submit"
              disabled={pinLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
            >
              {pinLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              Change PIN
            </button>
            <StatusBanner status={pinStatus} />
          </form>
        </SettingsCard>

        {/* ── Data Management ───────────────────────────────────────────── */}
        <SettingsCard icon={FileText} title="Data Management">
          <div className="space-y-3">
            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExport}
              disabled={exportLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#27272a] hover:bg-[#3f3f46] disabled:opacity-50 disabled:cursor-not-allowed text-[#fafafa] text-sm font-medium rounded-lg transition-colors border border-[#3f3f46]"
            >
              {exportLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Export Workouts as CSV
            </button>

            {/* Import CSV */}
            <div>
              <input
                ref={csvFileRef}
                type="file"
                accept=".csv"
                onChange={handleCSVImport}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => csvFileRef.current?.click()}
                disabled={importLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#27272a] hover:bg-[#3f3f46] disabled:opacity-50 disabled:cursor-not-allowed text-[#fafafa] text-sm font-medium rounded-lg transition-colors border border-[#3f3f46]"
              >
                {importLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                Import Workouts from CSV
              </button>
              <StatusBanner status={importStatus} />
            </div>

            {/* Import Renpho */}
            <div>
              <input
                ref={renphoFileRef}
                type="file"
                accept=".csv"
                onChange={handleRenphoImport}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => renphoFileRef.current?.click()}
                disabled={renphoLoading}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#27272a] hover:bg-[#3f3f46] disabled:opacity-50 disabled:cursor-not-allowed text-[#fafafa] text-sm font-medium rounded-lg transition-colors border border-[#3f3f46]"
              >
                {renphoLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Scale className="w-4 h-4" />
                )}
                Import Renpho CSV
              </button>
              <StatusBanner status={renphoStatus} />
            </div>
          </div>
        </SettingsCard>

        {/* ── Weight Logging ─────────────────────────────────────────────── */}
        <SettingsCard icon={Scale} title="Quick Weight Entry">
          <form onSubmit={handleWeightLog} className="space-y-3">
            <div>
              <label className="text-xs text-[#a1a1aa] mb-1 block">
                Weight (kg)
              </label>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                placeholder="e.g. 75.5"
                className="w-full px-3 py-2.5 bg-[#27272a] border border-[#3f3f46] rounded-lg text-sm text-[#fafafa] placeholder:text-[#71717a] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/40"
                required
              />
            </div>
            <button
              type="submit"
              disabled={weightLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
            >
              {weightLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              <Scale className="w-4 h-4" />
              Log Weight
            </button>
            <StatusBanner status={weightStatus} />
          </form>
        </SettingsCard>

        {/* ── About ──────────────────────────────────────────────────────── */}
        <SettingsCard icon={SettingsIcon} title="About">
          <div className="space-y-2 text-sm text-[#a1a1aa]">
            <div className="flex items-center justify-between">
              <span>App Version</span>
              <span className="text-[#fafafa] font-mono text-xs">v0.1.0</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Framework</span>
              <span className="text-[#fafafa] font-mono text-xs">
                Next.js 14
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Database</span>
              <span className="text-[#fafafa] font-mono text-xs">
                Supabase
              </span>
            </div>
          </div>
        </SettingsCard>
      </div>
    </div>
  );
}
