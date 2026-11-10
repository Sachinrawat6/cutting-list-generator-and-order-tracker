import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { getOrders2 } from '../api/nocodb';
import { fetchstyleDetailsFromGoogleSheet } from '../services/googleSheet.service';
const API_URL = 'https://picklist-backend.onrender.com/api/v1/qr-with-url';

const getToday = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
};

const CHANNELS = ['Myntra', 'Nykaa', 'Ajio', 'Shopify', 'TataCliq', 'ShoppersStop'];

const CHANNEL_COLORS = {
  Myntra: 'bg-pink-50 text-pink-700 ring-pink-200',
  Nykaa: 'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200',
  Ajio: 'bg-amber-50 text-amber-700 ring-amber-200',
  Shopify: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  TataCliq: 'bg-sky-50 text-sky-700 ring-sky-200',
  ShoppersStop: 'bg-violet-50 text-violet-700 ring-violet-200',
};

const DEFAULT_FILTERS = {
  sessionId: '',
  mode: 'date',
  date: getToday(),
  startDate: '',
  endDate: '',
  channel: '',
};

const formatDate = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '—';

const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

const ViewQrData = () => {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showFilters, setShowFilters] = useState(true);
  const [googleSheetData, setGoogleSheetData] = useState([]);
  const [downloadingChannel, setDownloadingChannel] = useState('');

  const fetchRecords = useCallback(async (currentFilters) => {
    try {
      setLoading(true);
      setError('');

      const params = new URLSearchParams();
      if (currentFilters.sessionId) params.set('sessionId', currentFilters.sessionId);

      if (currentFilters.mode === 'date' && currentFilters.date) {
        params.set('date', currentFilters.date);
      } else if (currentFilters.mode === 'range') {
        if (!currentFilters.startDate || !currentFilters.endDate) {
          setRecords([]);
          setError('Please pick a start and end date.');
          setLoading(false);
          return;
        }
        params.set('startDate', currentFilters.startDate);
        params.set('endDate', currentFilters.endDate);
      }

      const res = await fetch(`${API_URL}?${params.toString()}`);
      const result = await res.json();
      if (!res.ok) throw new Error(result.message || 'Could not load QR records.');

      let data = Array.isArray(result.data) ? result.data : [];
      if (currentFilters.channel) {
        data = data.filter(
          (item) => item.channel?.toLowerCase() === currentFilters.channel.toLowerCase()
        );
      }
      setRecords(data);
    } catch (err) {
      setError(err.message);
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords(DEFAULT_FILTERS);
  }, [fetchRecords]);

  const fetchGoogleSheetData = async () => {
    try {
      const response = await fetchstyleDetailsFromGoogleSheet();
      setGoogleSheetData(response || []);
      return response || [];
    } catch (error) {
      console.error('Failed to fetch Google Sheet data:', error);
      return [];
    }
  };

  useEffect(() => {
    fetchGoogleSheetData();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const setMode = (mode) => setFilters((prev) => ({ ...prev, mode }));

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchRecords(filters);
  };

  const handleReset = () => {
    setFilters(DEFAULT_FILTERS);
    fetchRecords(DEFAULT_FILTERS);
  };

  const activeChips = useMemo(() => {
    const chips = [];
    if (filters.sessionId) chips.push({ label: `Session #${filters.sessionId}` });
    if (filters.channel) chips.push({ label: filters.channel });
    if (filters.mode === 'date' && filters.date) chips.push({ label: formatDate(filters.date) });
    if (filters.mode === 'range' && filters.startDate && filters.endDate) {
      chips.push({ label: `${formatDate(filters.startDate)} → ${formatDate(filters.endDate)}` });
    }
    return chips;
  }, [filters]);

  /* ---------- Group records by channel ---------- */
  const groupedRecords = useMemo(() => {
    const map = new Map();
    records.forEach((item) => {
      const key = item.channel || 'Unknown';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(item);
    });
    // Sort channels alphabetically; items inside keep original order
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([channel, items]) => ({ channel, items, count: items.length }));
  }, [records]);

  /* ---------- Fetch style details from NocoDB using grouped channel qrIds ---------- */
  const getStyleDetailsFromNocoDb = useCallback(async (qrIds) => {
    if (!qrIds.length) return [];

    try {
      const results = await Promise.all(
        qrIds.map(async (qrId) => {
          try {
            const res = await getOrders2(qrId);
            return res;
          } catch (err) {
            console.error(`Failed to fetch order ${qrId}:`, err);
            return null;
          }
        })
      );
      return results.filter(Boolean);
    } catch (error) {
      console.error('Error fetching order details:', error);
      return [];
    }
  }, []);

  /* ---------- Download MRP tags for a specific channel group ---------- */
  const downloadMRPTags = async (channel, items) => {
    if (!items?.length) return;

    try {
      setDownloadingChannel(channel);

      // 1. Collect qrIds from this channel group only
      const qrIds = items.map((it) => Number(it.qrId)).filter((id) => Number.isFinite(id));

      if (!qrIds.length) {
        throw new Error(`No valid QR IDs found for ${channel}.`);
      }

      // 2. Fetch style details from NocoDB for these qrIds
      const styleDetails = await getStyleDetailsFromNocoDb(qrIds);

      if (!styleDetails.length) {
        throw new Error(`No NocoDB style details found for ${channel}.`);
      }

      // 3. Make sure Google Sheet data is loaded
      const sheetData = googleSheetData.length > 0 ? googleSheetData : await fetchGoogleSheetData();

      // 4. Build CSV
      const headers = [
        'Channel',
        'Style Number',
        'Size',
        'Color',
        'Brand',
        'Date',
        'Pattern#',
        'Style Type',
        'Style Name',
        'Style 1',
        'Style 2',
        'Accessory 1',
        'Accessory 2',
        'Wash Care',
        '(Do not touch) Order Id',
        'image 100x100 qr image',
        '(Do not touch) Order Id',
      ];

      const csvRows = [headers.join(',')];

      styleDetails.forEach((order) => {
        const matching =
          sheetData.find((p) => Number(p.style_number) === Number(order.style_number)) || {};
        const row = [
          `"${order.channel || channel || 'NA'}"`,
          `"${order.style_number || ''}"`,
          `"${order.size || ''}"`,
          `"${matching.color || 'Other'}"`,
          `"${order.brand || 'Qurvii'}"`,
          `"${order.created_at || new Date().toLocaleString()}"`,
          `"${matching.pattern_number || 'NA'}"`,
          `"${matching.style_type || 'NA'}"`,
          `"${matching.style_name || 'Qurvii Products'}"`,
          `"${matching.style_1 || ''}"`,
          `"${matching.style_2 || ''}"`,
          `"${matching.accessory1 || ''}"`,
          `"${matching.accessory2 || ''}"`,
          `"${matching.wash_care || ''}"`,
          `"${order.order_id || ''}"`,
          `"https://quickchart.io/qr?text=${order.order_id || ''}"`,
          `"${order.order_id || ''}"`,
        ];
        csvRows.push(row.join(','));
      });

      const csvContent = csvRows.join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute(
        'download',
        `MRP_Tags_${channel}_${new Date().toISOString().split('T')[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      console.log(`✅ MRP Tags for ${channel} downloaded (${styleDetails.length} rows).`);
    } catch (error) {
      console.error('❌ Error in downloadMRPTags:', error);
      alert(`❌ Error downloading MRP tags for ${channel}: ${error.message}`);
    } finally {
      setDownloadingChannel('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 mt-10">
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        {/* Header */}
        <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">QR Records</h1>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => fetchRecords(filters)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-6 rounded-xl border border-slate-200 bg-white">
          <button
            onClick={() => setShowFilters((v) => !v)}
            className="flex w-full items-center justify-between px-5 py-3 text-left"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">Filters</h2>
              <p className="text-xs text-slate-500">
                {activeChips.length
                  ? activeChips.map((c) => c.label).join(' · ')
                  : 'No filters applied'}
              </p>
            </div>
            <svg
              className={`h-5 w-5 text-slate-400 transition-transform ${showFilters ? 'rotate-180' : ''}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {showFilters && (
            <form onSubmit={handleSubmit} className="border-t border-slate-100 px-5 py-4">
              <div className="flex flex-wrap items-end gap-3">
                <div className="min-w-[130px] flex-1">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Session ID
                  </label>
                  <input
                    type="number"
                    name="sessionId"
                    value={filters.sessionId}
                    onChange={handleChange}
                    placeholder="e.g. 12345"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div className="min-w-[130px] flex-1">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Channel
                  </label>
                  <select
                    name="channel"
                    value={filters.channel}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  >
                    <option value="">All channels</option>
                    {CHANNELS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-[170px]">
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Date Mode
                  </label>
                  <div className="inline-flex w-full rounded-lg bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setMode('date')}
                      className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                        filters.mode === 'date'
                          ? 'bg-white text-slate-900 ring-1 ring-slate-200'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Single day
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('range')}
                      className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                        filters.mode === 'range'
                          ? 'bg-white text-slate-900 ring-1 ring-slate-200'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      Range
                    </button>
                  </div>
                </div>

                {filters.mode === 'date' ? (
                  <div className="min-w-[150px] flex-1">
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Date
                    </label>
                    <input
                      type="date"
                      name="date"
                      value={filters.date}
                      onChange={handleChange}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                ) : (
                  <>
                    <div className="min-w-[140px] flex-1">
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Start
                      </label>
                      <input
                        type="date"
                        name="startDate"
                        value={filters.startDate}
                        onChange={handleChange}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      />
                    </div>
                    <div className="min-w-[140px] flex-1">
                      <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                        End
                      </label>
                      <input
                        type="date"
                        name="endDate"
                        min={filters.startDate || undefined}
                        value={filters.endDate}
                        onChange={handleChange}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                      />
                    </div>
                  </>
                )}

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {loading ? 'Searching…' : 'Apply'}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Summary */}
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{records.length}</span> record
            {records.length === 1 ? '' : 's'} across{' '}
            <span className="font-semibold text-slate-900">{groupedRecords.length}</span> channel
            {groupedRecords.length === 1 ? '' : 's'}
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <svg
              className="mt-0.5 h-4 w-4 flex-shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <span>{error}</span>
          </div>
        )}

        {/* Grouped records */}
        <div className="space-y-0">
          {loading ? (
            <div className="flex items-center justify-center gap-3  border border-slate-200 bg-white px-5 py-16 text-sm text-slate-500">
              <svg className="h-5 w-5 animate-spin text-indigo-500" viewBox="0 0 24 24" fill="none">
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                />
              </svg>
              Loading records…
            </div>
          ) : groupedRecords.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-16 text-center">
              <div className="rounded-full bg-slate-100 p-3 text-slate-400">
                <svg
                  className="h-6 w-6"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"
                  />
                </svg>
              </div>
              <p className="text-sm font-medium text-slate-700">No QR records found</p>
              <p className="text-xs text-slate-500">Try a different session, channel, or date.</p>
            </div>
          ) : (
            groupedRecords.map((group) => (
              <div key={group.channel} className="overflow-hidden border border-slate-200 bg-white">
                {/* Group header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-5 py-3">
                  <div className="flex items-center gap-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                        CHANNEL_COLORS[group.channel] || 'bg-slate-50 text-slate-700 ring-slate-200'
                      }`}
                    >
                      {group.channel?.toUpperCase()}
                    </span>
                    <span className="text-xs font-medium text-slate-600">
                      {group.count} record{group.count === 1 ? '' : 's'}
                    </span>
                  </div>

                  <button
                    onClick={() => downloadMRPTags(group.channel, group.items)}
                    disabled={downloadingChannel === group.channel}
                    className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50"
                  >
                    {downloadingChannel === group.channel ? (
                      <>
                        <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                          <circle
                            className="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            strokeWidth="4"
                          />
                          <path
                            className="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                          />
                        </svg>
                        Preparing…
                      </>
                    ) : (
                      <>
                        <svg
                          className="h-3.5 w-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5 5-5M12 15V3"
                          />
                        </svg>
                        Download MRP Tags
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default ViewQrData;
