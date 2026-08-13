import axios from 'axios';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { getOrders, getTailors } from '../api/nocodb';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const ORDER_ID_MAPPING_URL = 'https://picklist-backend.onrender.com/api/v1/order_id/get';
const HISTORY_KEY = 'order_status_scan_history';
const ORDER_DETAILS_KEY = 'order_details_history';

const STATUS_STYLES = {
  completed: 'bg-emerald-100 text-emerald-700',
  pending: 'bg-amber-100 text-amber-700',
  in_progress: 'bg-blue-100 text-blue-700',
};

// Cache for API responses to avoid redundant calls
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

const getCachedOrFetch = async (key, fetchFn) => {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  const data = await fetchFn();
  cache.set(key, { data, timestamp: Date.now() });
  return data;
};

const OrderStatusTracker = () => {
  const [trackingId, setTrackingId] = useState('');
  const [order, setOrder] = useState(null);
  const [orderData, setOrderData] = useState(null);
  const [trackingDetails, setTrackingDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [savedOrders, setSavedOrders] = useState([]);
  const [multipleOrders, setMultipleOrders] = useState([]);
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const inputRef = useRef(null);
  const requestIdRef = useRef(0);

  useEffect(() => {
    // Load history and saved orders from localStorage
    const savedHistory = JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
    const savedOrdersData = JSON.parse(localStorage.getItem(ORDER_DETAILS_KEY)) || [];
    setHistory(savedHistory);
    setSavedOrders(savedOrdersData);
    inputRef.current?.focus();
  }, []);

  const saveToHistory = useCallback((id, results, orderDetailsList = null) => {
    // Save each order_id separately in history
    if (results && results.length > 0) {
      results.forEach((result, index) => {
        const entry = {
          tracking_id: id,
          order_id: result.order_id,
          found: true,
          scanned_at: new Date().toLocaleString(),
          order_index: index + 1,
          total_orders: results.length,
        };

        setHistory((prev) => {
          const filtered = prev.filter(
            (h) => !(h.tracking_id === id && h.order_id === result.order_id)
          );
          const updated = [entry, ...filtered];
          localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
          return updated;
        });

        // Save order details if available
        if (orderDetailsList && orderDetailsList[index]) {
          const orderDetails = orderDetailsList[index];
          const orderEntry = {
            tracking_id: id,
            order_id: result.order_id,
            style_number: orderDetails.style_number || 'N/A',
            size: orderDetails.size || 'N/A',
            channel: orderDetails.channel || 'N/A',
            employee_name: orderDetails.latest_employee || 'N/A',
            scanned_at: new Date().toLocaleString(),
            color: orderDetails.color || 'N/A',
            status: orderDetails.status || 'N/A',
            total_scans: orderDetails.total_scans || 0,
          };

          setSavedOrders((prev) => {
            const filtered = prev.filter(
              (h) => !(h.tracking_id === id && h.order_id === result.order_id)
            );
            const updated = [orderEntry, ...filtered];
            localStorage.setItem(ORDER_DETAILS_KEY, JSON.stringify(updated));
            return updated;
          });
        }
      });
    } else {
      // Save as not found
      const entry = {
        tracking_id: id,
        order_id: 'Not found',
        found: false,
        scanned_at: new Date().toLocaleString(),
      };

      setHistory((prev) => {
        const filtered = prev.filter((h) => h.tracking_id !== id);
        const updated = [entry, ...filtered];
        localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
        return updated;
      });
    }
  }, []);

  const fetchOrderAndTracking = useCallback(async (orderId) => {
    try {
      const [orderRes, tailorRes] = await Promise.all([
        getCachedOrFetch(`order_${orderId}`, () => getOrders(orderId)),
        getCachedOrFetch(`tailor_${orderId}`, () => getTailors(orderId)),
      ]);

      const details = orderRes?.list?.[0] || {};
      const sortedTracking = [...(tailorRes?.list || [])].sort(
        (a, b) => new Date(b.scanned_timestamp) - new Date(a.scanned_timestamp)
      );

      const latestEmployee = sortedTracking[0]?.employees?.user_name || 'N/A';

      return {
        details,
        sortedTracking,
        latestEmployee,
        totalScans: sortedTracking.length,
      };
    } catch (err) {
      console.error('Error fetching order/tracking details:', err);
      return null;
    }
  }, []);

  const fetchTrackingDetails = useCallback(
    async (id) => {
      if (!id || !id.trim()) return;

      const requestId = ++requestIdRef.current;
      const isStale = () => requestId !== requestIdRef.current;

      setLoading(true);
      setError(null);
      setOrder(null);
      setOrderData(null);
      setTrackingDetails(null);
      setMultipleOrders([]);
      setSelectedOrderId(null);

      try {
        const response = await getCachedOrFetch(`tracking_${id}`, () =>
          axios.get(`${ORDER_ID_MAPPING_URL}?tracking_id=${id}`)
        );

        if (isStale()) return;

        const data = response.data?.data;

        if (data && data.length > 0) {
          setMultipleOrders(data);

          const orderDetailsPromises = data.map((item) => fetchOrderAndTracking(item.order_id));

          const orderDetailsResults = await Promise.all(orderDetailsPromises);

          if (isStale()) return;

          const validResults = orderDetailsResults.filter((result) => result !== null);

          if (validResults.length > 0) {
            setSelectedOrderId(data[0].order_id);

            const firstOrderDetails = orderDetailsResults[0];
            setOrder(data);
            setOrderData(firstOrderDetails?.details || {});
            setTrackingDetails(firstOrderDetails?.sortedTracking || []);

            saveToHistory(
              id,
              data,
              orderDetailsResults.map((result) => ({
                ...result?.details,
                latest_employee: result?.latestEmployee,
                total_scans: result?.totalScans,
              }))
            );
          } else {
            setOrder([]);
            saveToHistory(id, null);
          }
        } else {
          setOrder([]);
          saveToHistory(id, null);
        }
      } catch (err) {
        console.error('Failed to fetch tracking details:', err);
        if (!isStale()) setError('Could not fetch this tracking id. Please try again.');
        saveToHistory(id, null);
      } finally {
        if (!isStale()) {
          setLoading(false);
          setTrackingId('');
          inputRef.current?.focus();
        }
      }
    },
    [fetchOrderAndTracking, saveToHistory]
  );

  const handleOrderSelect = useCallback(
    async (orderId) => {
      setSelectedOrderId(orderId);
      setLoading(true);

      try {
        const orderInfo = await fetchOrderAndTracking(orderId);
        if (orderInfo) {
          setOrderData(orderInfo.details);
          setTrackingDetails(orderInfo.sortedTracking);
        }
      } catch (err) {
        console.error('Error fetching order details:', err);
        setError('Could not fetch order details. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [fetchOrderAndTracking]
  );

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') fetchTrackingDetails(trackingId);
  };

  const handleInputChange = (e) => {
    setTrackingId(e.target.value);
  };

  const clearHistory = () => {
    if (!window.confirm('Clear all scan history?')) return;
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(ORDER_DETAILS_KEY);
    setHistory([]);
    setSavedOrders([]);
  };

  // Export to PDF function with sorting
  const exportToPDF = () => {
    if (savedOrders.length === 0) {
      alert('No saved orders to export!');
      return;
    }

    // Sort orders: ones with employee name first, then ones without
    const sortedOrders = [...savedOrders].sort((a, b) => {
      const aHasEmployee = a.employee_name && a.employee_name !== 'N/A' && a.employee_name !== '';
      const bHasEmployee = b.employee_name && b.employee_name !== 'N/A' && b.employee_name !== '';

      // If both have employee or both don't have, sort by tracking_id
      if (aHasEmployee === bHasEmployee) {
        return a.tracking_id.localeCompare(b.tracking_id);
      }

      // Put orders with employee first
      return aHasEmployee ? -1 : 1;
    });

    // Create new PDF document with landscape orientation
    const doc = new jsPDF('p', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();

    // Header with gradient effect
    doc.setFillColor(0, 51, 102);
    doc.rect(0, 0, pageWidth, 15, 'F');

    // Title
    doc.setFontSize(18);
    doc.setTextColor(255, 255, 255);
    doc.text('Order Tracking Report', pageWidth / 2, 10, { align: 'center' });

    // Metadata
    doc.setTextColor(80, 80, 80);
    doc.setFontSize(9);
    const dateStr = new Date().toLocaleString();
    doc.text(`Generated: ${dateStr}`, 14, 22);
    doc.text(`Total Orders: ${sortedOrders.length}`, pageWidth - 14, 22, { align: 'right' });

    // Count orders without employee
    const ordersWithoutEmployee = sortedOrders.filter(
      (order) => !order.employee_name || order.employee_name === 'N/A' || order.employee_name === ''
    );

    if (ordersWithoutEmployee.length > 0) {
      doc.setTextColor(200, 50, 50);
      doc.setFontSize(8);
      doc.text(`⚠️ ${ordersWithoutEmployee.length} order(s) without employee assignment`, 14, 28);
    }

    // Horizontal line
    doc.setDrawColor(200, 200, 200);
    doc.line(14, 30, pageWidth - 14, 30);

    // Prepare table data with proper formatting
    const tableData = sortedOrders.map((order, index) => {
      // Check if employee exists
      const hasEmployee =
        order.employee_name && order.employee_name !== 'N/A' && order.employee_name !== '';

      return [
        index + 1,
        order.tracking_id || 'N/A',
        order.order_id || 'N/A',
        order.style_number || 'N/A',
        order.size || 'N/A',
        order.channel || 'N/A',
        hasEmployee ? order.employee_name?.split('/ ')[0] || order.employee_name : '⚠️ No Employee',
        order.scanned_at || 'N/A',
      ];
    });

    // Generate table using autoTable
    autoTable(doc, {
      startY: 34,
      head: [
        [
          { content: '#', styles: { cellWidth: 8, fontSize: 8 } },
          { content: 'Tracking ID', styles: { cellWidth: 28, fontSize: 7 } },
          { content: 'Order ID', styles: { cellWidth: 22, fontSize: 7 } },
          { content: 'Style #', styles: { cellWidth: 20, fontSize: 7 } },
          { content: 'Size', styles: { cellWidth: 15, fontSize: 7 } },
          { content: 'Channel', styles: { cellWidth: 22, fontSize: 7 } },
          { content: 'Employee', styles: { cellWidth: 25, fontSize: 7 } },
          { content: 'Scanned At', styles: { cellWidth: 32, fontSize: 6 } },
        ],
      ],
      body: tableData,
      theme: 'striped',
      headStyles: {
        fillColor: [41, 128, 185],
        textColor: [255, 255, 255],
        fontSize: 7,
        fontStyle: 'bold',
        halign: 'center',
        valign: 'middle',
      },
      bodyStyles: {
        fontSize: 7,
        cellPadding: 2,
        valign: 'middle',
      },
      alternateRowStyles: {
        fillColor: [245, 247, 250],
      },
      styles: {
        lineColor: [200, 200, 200],
        lineWidth: 0.1,
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 8 },
        1: { cellWidth: 28, font: 'helvetica' },
        2: { cellWidth: 22, font: 'helvetica' },
        3: { cellWidth: 20 },
        4: { cellWidth: 15, halign: 'center' },
        5: { cellWidth: 22 },
        6: { cellWidth: 25 },
        7: { halign: 'center', cellWidth: 12 },
        8: { cellWidth: 32, fontSize: 6 },
      },
      margin: { left: 14, right: 14 },
      didDrawPage: (data) => {
        const pageHeight = doc.internal.pageSize.getHeight();

        // Footer line
        doc.setDrawColor(200, 200, 200);
        doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

        // Footer text
        doc.setFontSize(7);
        doc.setTextColor(150, 150, 150);
        doc.text('🔒 Confidential - Secure Order Tracking System', pageWidth / 2, pageHeight - 6, {
          align: 'center',
        });
        doc.text(`Page ${data.pageNumber}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
      },
      didParseCell: (data) => {
        // Highlight rows without employee
        if (data.section === 'body') {
          const rowIndex = data.row.index;
          const order = sortedOrders[rowIndex];
          if (order) {
            const hasEmployee =
              order.employee_name && order.employee_name !== 'N/A' && order.employee_name !== '';
            if (!hasEmployee && data.column.index === 6) {
              data.cell.styles.textColor = [200, 50, 50];
              data.cell.styles.fontStyle = 'bold';
            }
            if (!hasEmployee) {
              data.cell.styles.fillColor = [255, 240, 240];
            }
          }
        }
      },
    });

    // Add summary section at the end
    const finalY = doc.internal.pageSize.getHeight() - 25;
    doc.setFontSize(8);
    doc.setTextColor(80, 80, 80);
    doc.text(`Summary: ${sortedOrders.length} total orders`, 14, finalY);

    const withEmployee = sortedOrders.filter(
      (order) => order.employee_name && order.employee_name !== 'N/A' && order.employee_name !== ''
    ).length;

    doc.text(`✓ Orders with employee: ${withEmployee}`, 14, finalY + 5);
    doc.text(`⚠️ Orders without employee: ${sortedOrders.length - withEmployee}`, 14, finalY + 10);

    // Save PDF
    const fileName = `order_tracking_report_${new Date().toISOString().split('T')[0]}.pdf`;
    doc.save(fileName);
  };

  const latestEmployeeName = trackingDetails?.[0]?.employees?.user_name || 'N/A';
  const totalScans = trackingDetails?.length || 0;

  return (
    <div
      className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/40 pt-16 pb-8 px-4 sm:px-6 lg:px-8"
      style={{ fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif" }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
        .custom-scrollbar::-webkit-scrollbar { width: 6px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }
        .multiple-orders-btn {
          transition: all 0.2s ease;
        }
        .multiple-orders-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        }
        .multiple-orders-btn.active {
          border-color: #2563eb;
          background-color: #eff6ff;
        }
      `}</style>

      <div className="container mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 shadow-lg shadow-blue-600/20">
              <svg
                className="h-6 w-6 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div>
              <p className="text-xs font-semibold tracking-[0.2em] text-blue-600 uppercase">
                Order Lookup System
              </p>
              <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                Scan &amp; Track Orders
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Scan a tracking ID to instantly find its mapped order
              </p>
            </div>
          </div>

          {/* Export PDF Button */}
          {savedOrders.length > 0 && (
            <button
              onClick={exportToPDF}
              className="flex items-center gap-2 bg-red-600 text-white font-semibold py-3 px-6 rounded-xl
                         hover:bg-red-700 active:scale-[0.98] transition-all duration-200
                         shadow-sm shadow-red-600/20 cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              Export PDF
              <span className="bg-white/20 px-2 py-0.5 rounded-full text-xs">
                {savedOrders.length}
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Left: scanner + result */}
          <div className="lg:w-3/5">
            <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-sm shadow-slate-900/[0.02] transition-all duration-200 hover:border-blue-200">
              <label className="block text-xs font-semibold text-slate-600 uppercase tracking-[0.15em] mb-2.5">
                Tracking ID
              </label>
              <div className="flex gap-3">
                <input
                  ref={inputRef}
                  value={trackingId}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  type="text"
                  placeholder="Scan or enter tracking ID..."
                  className="flex-1 font-mono text-base bg-slate-50 border-2 border-slate-200 rounded-xl px-4 py-3.5
                             focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10
                             placeholder:text-slate-400 transition-all duration-200"
                  autoFocus
                />
                <button
                  onClick={() => fetchTrackingDetails(trackingId)}
                  disabled={loading}
                  className="bg-blue-600 text-white font-semibold py-3.5 px-8 rounded-xl
                             hover:bg-blue-700 active:scale-[0.98] transition-all duration-200
                             disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer
                             shadow-sm shadow-blue-600/20 min-w-[120px]"
                >
                  {loading ? (
                    <span className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      Loading...
                    </span>
                  ) : (
                    'Search'
                  )}
                </button>
              </div>

              {error && (
                <p className="mt-4 text-sm text-red-600 bg-red-50 border-2 border-red-200 rounded-xl px-4 py-3 flex items-center gap-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {error}
                </p>
              )}

              <div className="mt-7">
                {loading && (
                  <div className="flex items-center justify-center py-12">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
                      <span className="text-sm text-slate-500 font-medium">
                        Fetching order details...
                      </span>
                    </div>
                  </div>
                )}

                {!loading && order && order.length > 0 && orderData && (
                  <div className="space-y-4 animate-fadeIn">
                    {/* Multiple Orders Warning */}
                    {multipleOrders.length > 1 && (
                      <div className="border-2 border-amber-200 rounded-2xl p-4 bg-amber-50/50">
                        <div className="flex items-start gap-3">
                          <div className="text-amber-600 text-lg">⚠️</div>
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-amber-700">
                              Multiple Orders Found for this Tracking ID
                            </p>
                            <p className="text-xs text-amber-600 mt-1">
                              This tracking ID is associated with {multipleOrders.length} different
                              orders. Click on an order ID below to view its details.
                            </p>
                            <div className="flex flex-wrap gap-2 mt-3">
                              {multipleOrders.map((item) => (
                                <button
                                  key={item.order_id}
                                  onClick={() => handleOrderSelect(item.order_id)}
                                  className={`multiple-orders-btn px-4 py-2 rounded-lg border-2 text-sm font-semibold
                                    ${
                                      selectedOrderId === item.order_id
                                        ? 'active border-blue-500 bg-blue-50 text-blue-700'
                                        : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300'
                                    }`}
                                >
                                  Order #{item.order_id}
                                  {selectedOrderId === item.order_id && (
                                    <span className="ml-2 text-blue-500">✓</span>
                                  )}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Order details */}
                    <div className="border-2 border-emerald-200 rounded-2xl p-6 bg-emerald-50/50">
                      <div className="flex items-center gap-2 mb-5">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                        <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
                          Order Found {multipleOrders.length > 1 && `(${selectedOrderId})`}
                        </span>
                        <div className="flex-1"></div>
                        <span className="text-[10px] font-mono text-emerald-600 bg-emerald-100 px-2.5 py-1 rounded-full">
                          ✓ Verified
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
                        {[
                          ['Order ID', selectedOrderId || order[0]?.order_id],
                          ['Style Number', orderData.style_number],
                          ['Size', orderData.size],
                          ['Channel', orderData.channel],
                          ['Color', orderData.color],
                        ].map(([label, value]) => (
                          <div key={label} className="min-w-0">
                            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-[0.15em] mb-1.5">
                              {label}
                            </p>
                            <p className="font-mono text-lg font-bold text-slate-900 tracking-tight truncate">
                              {value || 'N/A'}
                            </p>
                          </div>
                        ))}
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-[0.15em] mb-1.5">
                            Status
                          </p>
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                              STATUS_STYLES[orderData.status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {orderData.status || 'N/A'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Tracking details */}
                    <div className="border-2 border-blue-200 rounded-2xl p-6 bg-blue-50/30">
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                          <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                          <span className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
                            Scan Tracking
                          </span>
                        </div>
                        <span className="text-xs font-medium text-blue-600">
                          {totalScans} scans
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-5">
                        <div>
                          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-[0.15em] mb-1.5">
                            Latest Scanned By
                          </p>
                          <p className="font-mono text-lg font-bold text-slate-900 tracking-tight">
                            {latestEmployeeName}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-[0.15em] mb-1.5">
                            Total Scans
                          </p>
                          <p className="font-mono text-lg font-bold text-slate-900 tracking-tight">
                            {totalScans}
                          </p>
                        </div>
                      </div>

                      {trackingDetails && trackingDetails.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-blue-100">
                          <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-[0.15em] mb-2.5">
                            Recent Scans
                          </p>
                          <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                            {trackingDetails.slice(0, 3).map((detail, index) => (
                              <div
                                key={index}
                                className="flex items-center justify-between bg-white/50 rounded-lg px-3 py-2"
                              >
                                <span className="text-xs font-mono text-slate-600">
                                  {detail.employees?.user_name || 'Unknown'}
                                </span>
                                <span className="text-[10px] font-mono text-slate-400">
                                  {new Date(detail.scanned_timestamp).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {!loading && order && order.length === 0 && (
                  <div className="text-center py-12 border-2 border-amber-200 rounded-2xl bg-amber-50/50">
                    <div className="text-4xl mb-2">🔍</div>
                    <p className="text-slate-600 font-medium">
                      No order mapped to this tracking ID
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      Please verify the tracking ID and try again
                    </p>
                  </div>
                )}

                {!loading && !order && !error && (
                  <div className="text-center py-12 border-2 border-slate-200 border-dashed rounded-2xl bg-slate-50/50">
                    <div className="text-4xl mb-2">📋</div>
                    <p className="text-slate-500 font-medium">Ready to scan</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Scan a tracking ID to see order details
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: scan history */}
          <div className="lg:w-2/5">
            <div className="bg-white border border-slate-200 rounded-2xl p-7 shadow-sm shadow-slate-900/[0.02] transition-all duration-200 hover:border-blue-200">
              <div className="flex items-center justify-between mb-5 pb-4 border-b-2 border-slate-100">
                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                  Scan History
                  <span className="text-xs font-semibold bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full">
                    {history.length}
                  </span>
                </h2>
                {history.length > 0 && (
                  <button
                    onClick={clearHistory}
                    className="text-xs font-semibold text-red-500 hover:text-red-700
                               px-3 py-1.5 border-2 border-red-200 rounded-lg
                               hover:bg-red-50 transition-all duration-200 cursor-pointer"
                  >
                    Clear All
                  </button>
                )}
              </div>

              <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1 custom-scrollbar">
                {history.length === 0 && (
                  <div className="text-center py-16">
                    <div className="text-4xl mb-3">🕐</div>
                    <p className="text-sm text-slate-400 font-medium">No scans yet</p>
                    <p className="text-xs text-slate-300 mt-1">
                      Start scanning to build your history
                    </p>
                  </div>
                )}

                {history.map((h, index) => (
                  <div
                    key={`${h.tracking_id}-${h.order_id}-${index}`}
                    className={`flex items-center justify-between border-2 rounded-xl px-4 py-3.5
                               transition-all duration-200 hover:border-blue-200 hover:bg-slate-50
                               ${h.found ? 'border-slate-200' : 'border-red-100 bg-red-50/30'}`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-mono text-sm font-semibold text-slate-900 truncate">
                          {h.tracking_id}
                        </p>
                        {h.total_orders > 1 && (
                          <span className="text-[9px] font-bold text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-full whitespace-nowrap">
                            {h.order_index}/{h.total_orders}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                        <svg
                          className="w-3 h-3"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                          />
                        </svg>
                        {h.scanned_at}
                      </p>
                    </div>
                    <div className="text-right ml-3 flex-shrink-0">
                      <p
                        className={`font-mono text-sm font-bold ${
                          h.found ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {h.order_id}
                      </p>
                      {!h.found && (
                        <span className="text-[10px] font-semibold text-red-400 uppercase tracking-wider">
                          Not Found
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Saved Orders Summary */}
        {savedOrders.length > 0 && (
          <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm shadow-slate-900/[0.02]">
            <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <svg className="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9 2a1 1 0 000 2h2a1 1 0 100-2H9z" />
                <path
                  fillRule="evenodd"
                  d="M4 5a2 2 0 012-2 3 3 0 003 3h2a3 3 0 003-3 2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V5zm3 4a1 1 0 000 2h.01a1 1 0 100-2H7zm3 0a1 1 0 000 2h3a1 1 0 100-2h-3zm-3 4a1 1 0 100 2h.01a1 1 0 100-2H7zm3 0a1 1 0 100 2h3a1 1 0 100-2h-3z"
                  clipRule="evenodd"
                />
              </svg>
              Saved Orders in Local Storage
              <span className="text-xs font-semibold bg-green-100 text-green-700 px-2.5 py-0.5 rounded-full">
                {savedOrders.length}
              </span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 max-h-32 overflow-y-auto custom-scrollbar">
              {savedOrders.slice(0, 8).map((order, index) => (
                <div
                  key={index}
                  className={`bg-slate-50 border rounded-lg px-3 py-2 text-xs ${
                    !order.employee_name || order.employee_name === 'N/A'
                      ? 'border-red-200 bg-red-50/30'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-semibold text-slate-700">
                      {order.tracking_id}
                    </span>
                    <span className="text-[10px] text-slate-400">{order.scanned_at}</span>
                  </div>
                  <div className="flex gap-2 mt-1 text-[10px] text-slate-600">
                    <span>Style: {order.style_number}</span>
                    <span>Size: {order.size}</span>
                    <span>Channel: {order.channel}</span>
                  </div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {order.employee_name && order.employee_name !== 'N/A' ? (
                      `Employee: ${order.employee_name}`
                    ) : (
                      <span className="text-red-500 font-semibold">⚠️ No Employee</span>
                    )}
                  </div>
                </div>
              ))}
              {savedOrders.length > 8 && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-xs flex items-center justify-center">
                  +{savedOrders.length - 8} more orders
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-12 text-center">
          <p className="text-[10px] font-medium text-slate-400 uppercase tracking-[0.2em]">
            Secure Order Tracking System
          </p>
        </div>
      </div>
    </div>
  );
};

export default OrderStatusTracker;
