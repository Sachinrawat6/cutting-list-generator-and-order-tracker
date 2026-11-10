import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_URL = 'https://picklist-backend.onrender.com/api/v1/qr-with-url';
const STORAGE_KEY = 'qr_scan_data';
const SESSION_KEY = 'qr_session_id';
const channels = ['myntra', 'shopify', 'ajio', 'tatacliq', 'nykaa', 'shoppersstop'];

const QrWithUrl = () => {
  const [showScan, setShowScan] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [localStorageData, setLocalStorageData] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  // Load saved data + session from localStorage on mount
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      setLocalStorageData(saved);

      const savedSession = localStorage.getItem(SESSION_KEY);
      if (savedSession) setSessionId(savedSession);
    } catch (err) {
      console.error('Failed to load localStorage data:', err);
    }
  }, []);

  // Persist scan data whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localStorageData));
    } catch (err) {
      console.error('Failed to save to localStorage:', err);
    }
  }, [localStorageData]);

  // Persist session id whenever it changes
  useEffect(() => {
    try {
      if (sessionId) {
        localStorage.setItem(SESSION_KEY, sessionId);
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (err) {
      console.error('Failed to save session id:', err);
    }
  }, [sessionId]);

  const handleChannelChange = (e) => {
    const value = e.target.value;
    setSelectedChannel(value);

    if (value) {
      // Generate + persist a fresh session id when a channel is selected
      const newSessionId = String(Date.now());
      setSessionId(newSessionId);
      setShowScan(true);
    } else {
      setSessionId('');
      setShowScan(false);
    }
  };

  const handleScan = () => {
    const trimmed = inputValue.trim();

    if (!trimmed) {
      setStatusMessage({ type: 'error', text: 'Please enter or scan a URL first.' });
      return;
    }

    const isHttps = trimmed.toLowerCase().startsWith('https');

    // Check for duplicate URL (case-insensitive)
    const existing = localStorageData.find((d) => d.url.toLowerCase() === trimmed.toLowerCase());

    if (existing) {
      // Update the existing entry instead of adding a new one
      setLocalStorageData((prev) =>
        prev.map((d) =>
          d.id === existing.id
            ? {
                ...d,
                url: trimmed,
                channel: selectedChannel,
                sesseionId: sessionId,
                qrId: trimmed, // scanned value saved as qrId
                isHttps,
                scannedAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                scanCount: (d.scanCount || 1) + 1,
              }
            : d
        )
      );

      setInputValue('');
      setStatusMessage({
        type: 'success',
        text: `Duplicate detected — existing entry updated (scan #${(existing.scanCount || 1) + 1}).`,
      });
      setTimeout(() => setStatusMessage(null), 2500);
      return;
    }

    // New entry — qrId is the scanned value itself
    const newEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      url: trimmed,
      channel: selectedChannel,
      sesseionId: sessionId,
      qrId: trimmed, // scanned value saved as qrId
      isHttps,
      scannedAt: new Date().toISOString(),
      scanCount: 1,
    };

    setLocalStorageData((prev) => [newEntry, ...prev]);
    setInputValue('');
    setStatusMessage({
      type: 'success',
      text: `Scanned ${isHttps ? 'HTTPS' : 'Non-HTTPS'} URL added to ${isHttps ? 'Left' : 'Right'} column.`,
    });
    setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleScan();
  };

  const handlePostScans = async () => {
    // Ignore HTTPS URLs — only post non-HTTPS entries
    const nonHttpsOnly = localStorageData.filter((d) => !d.url?.toLowerCase().startsWith('https'));

    if (nonHttpsOnly.length === 0) {
      setStatusMessage({ type: 'error', text: 'No non-HTTPS URLs available to post.' });
      setTimeout(() => setStatusMessage(null), 2500);
      return;
    }

    try {
      setIsPosting(true);

      // Build payload: qrId holds the scanned value, converted to Number
      const payload = nonHttpsOnly.map((d) => ({
        channel: d.channel,
        sessionId: Number(d.sesseionId),
        qrId: Number(d.qrId),
      }));

      console.log('Payload being sent:', JSON.stringify(payload, null, 2));

      const response = await axios.post(API_URL, payload, {
        headers: { 'Content-Type': 'application/json' },
      });

      console.log('Post response:', response.data);
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(SESSION_KEY);
      setLocalStorageData([]);
      setSessionId('');

      setStatusMessage({
        type: 'success',
        text: `Successfully posted ${payload.length} non-HTTPS record(s).`,
      });
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (error) {
      console.error('Post failed. Status:', error.response?.status);
      console.error('Post failed. Response data:', error.response?.data);
      console.error('Post failed. Message:', error.message);

      const backendMsg =
        error.response?.data?.message ||
        (Array.isArray(error.response?.data?.errors)
          ? error.response.data.errors.join(', ')
          : null) ||
        error.message;

      setStatusMessage({
        type: 'error',
        text: `Post failed: ${backendMsg}`,
      });
      setTimeout(() => setStatusMessage(null), 4000);
    } finally {
      setIsPosting(false);
    }
  };

  const handleClearAll = () => {
    if (!window.confirm('Are you sure you want to clear all scanned data?')) return;
    setLocalStorageData([]);
    localStorage.removeItem(STORAGE_KEY);
    setStatusMessage({ type: 'success', text: 'All scan data cleared.' });
    setTimeout(() => setStatusMessage(null), 2500);
  };

  const httpsItems = localStorageData.filter((d) => d.isHttps);
  const nonHttpsItems = localStorageData.filter((d) => !d.isHttps);

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-4 mt-10">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-5">
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">QR Scanner </h1>
        </div>

        {/* Control Panel */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 mb-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Channel selector */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wide">
                Channel
              </label>
              <select
                value={selectedChannel}
                onChange={handleChannelChange}
                className="w-full py-2 px-3 border border-slate-300 rounded-lg bg-white text-slate-700 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition cursor-pointer"
              >
                <option value="">Select Channel</option>
                {channels.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* Session ID */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wide">
                Session ID
              </label>
              <div className="py-2 px-3 border border-slate-200 rounded-lg bg-slate-50 text-slate-700 font-mono text-sm truncate">
                {sessionId || '—'}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-end gap-2">
              <button
                onClick={handlePostScans}
                disabled={isPosting || nonHttpsItems.length === 0}
                className="flex-1 py-2 px-3 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition"
              >
                {isPosting ? 'Posting…' : `Scan Complete ${nonHttpsItems.length} Non-HTTPS`}
              </button>
              <button
                onClick={handleClearAll}
                disabled={localStorageData.length === 0}
                className="py-2 px-3 rounded-lg bg-rose-50 text-rose-600 text-sm font-medium border border-rose-200 hover:bg-rose-100 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Scanner input */}
          {showScan && (
            <div className="mt-3">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5 uppercase tracking-wide">
                Scan / Paste URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Scan QR code or paste URL…"
                  className="flex-1 py-2 px-3 border border-slate-300 rounded-lg text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition"
                  autoFocus
                />
                <button
                  onClick={handleScan}
                  className="py-2 px-5 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700 transition"
                >
                  Scan
                </button>
              </div>
            </div>
          )}

          {/* Status message */}
          {statusMessage && (
            <div
              className={`mt-3 text-sm rounded-lg px-3 py-2 border ${
                statusMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {statusMessage.text}
            </div>
          )}
        </div>

        {/* Two-column URL view */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <UrlColumn
            title="HTTPS URLs"
            subtitle="Ignored on post"
            accent="emerald"
            items={httpsItems}
            emptyText="No HTTPS URLs scanned yet."
          />
          <UrlColumn
            title="Non-HTTPS URLs"
            subtitle="Valid · will be posted"
            accent="rose"
            items={nonHttpsItems}
            emptyText="No non-HTTPS URLs scanned yet."
          />
        </div>
      </div>
    </div>
  );
};

/* ---------- Reusable column component ---------- */
const UrlColumn = ({ title, subtitle, accent, items, emptyText }) => {
  const accentMap = {
    emerald: {
      bar: 'bg-emerald-500',
      badge: 'bg-emerald-100 text-emerald-700',
    },
    rose: {
      bar: 'bg-rose-500',
      badge: 'bg-rose-100 text-rose-700',
    },
  };
  const theme = accentMap[accent];

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
      <div className={`h-1 ${theme.bar}`} />
      <div className="px-3 py-2.5 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-slate-800 text-sm">{title}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
        </div>
        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${theme.badge}`}>
          {items.length}
        </span>
      </div>

      <div className="p-2 space-y-1.5 max-h-[420px] overflow-y-auto">
        {items.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-6">{emptyText}</p>
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-white transition"
            >
              <p className="text-xs text-slate-800 break-all font-mono leading-relaxed">
                {item.url}
              </p>
              <div className="flex flex-wrap gap-1.5 mt-1 text-xs text-slate-500">
                <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200">
                  {item.channel?.toUpperCase() || '—'}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-mono">
                  ID: {item.qrId}
                </span>
                {item.scanCount > 1 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 border border-amber-200">
                    ×{item.scanCount}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default QrWithUrl;
