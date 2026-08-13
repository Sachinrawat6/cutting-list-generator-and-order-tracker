import axios from "axios";
import { PulseLoader } from "react-spinners";
import { useGlobalContext } from "../context/PicklistRecordContext";
import fetchOrdersFromNocoDbWithSyncId from "../utility/FetchFromNocoDbWithSynId";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";

const AlterLog = () => {
    const [filteredData, setFilteredData] = useState([]);
    const [syncLogData, setSyncLogData] = useState([]);
    const [loading, setLoading] = useState(false);
    const [channelFilter, setChannelFilter] = useState("");
    const [dateFilter, setDateFilter] = useState("");
    const [orderCounts, setOrderCounts] = useState({});

    const fetchSyncLogData = async () => {
        setLoading(true);
        try {
            const response = await axios.get(`https://picklist-backend.onrender.com/api/v1/alteration`);
            setSyncLogData(response.data.data);

        } catch (error) {
            console.log("Failed to get synclog data error :: ", error);
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        fetchSyncLogData();
    }, [])

    useEffect(() => {
        // Apply filters whenever syncLogData or filter values change
        let result = syncLogData;

        if (channelFilter) {
            result = result.filter(record =>
                record.channel?.toLowerCase().includes(channelFilter.toLowerCase())
            )
        }

        if (dateFilter) {
            const filterDate = new Date(dateFilter).setHours(0, 0, 0, 0);
            result = result.filter(record => {
                const recordDate = new Date(record.createdAt).setHours(0, 0, 0, 0);
                return recordDate === filterDate;
            });
        }

        setFilteredData(result);
    }, [syncLogData, channelFilter, dateFilter]);

    const loadAllOrderCounts = async (records) => {
        const counts = {};

        for (const rec of records) {
            try {
                const data = await fetchOrdersFromNocoDbWithSyncId(rec.sync_id);
                counts[rec.sync_id] = data.filter((o) => o?.status === "pending").length;
            } catch (error) {
                counts[rec.sync_id] = 0;
            }
        }

        setOrderCounts(counts);
    };

    useEffect(() => {
        if (filteredData.length > 0) {
            loadAllOrderCounts(filteredData);
        }
    }, [filteredData]);


    if (loading) {
        return (
            <div className="flex justify-center items-center h-64 mt-15">
                <PulseLoader color="#2563EB" size={12} />
            </div>
        );
    }

    return (
        <div className="px-4 sm:px-6 lg:px-8 py-10 mt-15 container mx-auto">
            {/* Header Section */}
            <div className="mb-8">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Alteration Log</h1>
                        <p className="mt-2 text-sm text-gray-600 max-w-2xl">
                            Monitor and track all synchronized picklist records with detailed alteration history and status.
                        </p>
                    </div>
                    <div className="mt-4 sm:mt-0">
                        <button
                            onClick={fetchSyncLogData}
                            className="inline-flex items-center px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors duration-200 shadow-sm"
                        >
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Refresh Data
                        </button>
                    </div>
                </div>
            </div>

            {/* Filter Controls */}
            <div className="mb-8 bg-white p-6 rounded-xl shadow-sm border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Filters</h3>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div>
                        <label htmlFor="channel-filter" className="block text-sm font-medium text-gray-700 mb-2">
                            Channel
                        </label>
                        <select
                            onChange={(e) => setChannelFilter(e.target.value)}
                            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors cursor-pointer"
                            value={channelFilter}
                        >
                            <option value="">All Channels</option>
                            <option value="Myntra">Myntra</option>
                            <option value="Nykaa">Nykaa</option>
                            <option value="Ajio">Ajio</option>
                            <option value="Tatacliq">Tatacliq</option>
                            <option value="Shopify">Shopify</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="date-filter" className="block text-sm font-medium text-gray-700 mb-2">
                            Date
                        </label>
                        <div className="relative">
                            <input
                                type="date"
                                id="date-filter"
                                value={dateFilter}
                                onChange={(e) => setDateFilter(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors cursor-pointer"
                            />
                            {dateFilter && (
                                <button
                                    onClick={() => setDateFilter("")}
                                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="flex items-end">
                        <button
                            onClick={() => {
                                setChannelFilter("");
                                setDateFilter("");
                            }}
                            className="w-full px-4 py-2.5 border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 rounded-lg font-medium transition-colors duration-200"
                        >
                            Clear All Filters
                        </button>
                    </div>
                </div>
            </div>

            {/* Results Summary */}
            <div className="mb-4 flex items-center justify-between">
                <div>
                    <span className="text-sm text-gray-600">
                        Showing <span className="font-semibold text-gray-900">{filteredData.length}</span> of{" "}
                        <span className="font-semibold text-gray-900">{syncLogData.length}</span> records
                    </span>
                </div>
                {filteredData.length > 0 && (
                    <div className="text-sm text-gray-500">
                        Sorted by: <span className="font-medium text-gray-700">Most Recent</span>
                    </div>
                )}
            </div>

            {/* Table Section */}
            <div className="bg-white shadow-lg rounded-xl overflow-hidden ring-1 ring-gray-200">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    #
                                </th>
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Channel
                                </th>
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Picklist ID
                                </th>
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Sync ID
                                </th>
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Created At
                                </th>
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Cutting Count
                                </th>
                                <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {filteredData.length > 0 ? (
                                filteredData.map((record, i) => (
                                    <tr
                                        key={record.id || i}
                                        className={`${(record.cutting_status?.toLowerCase() === "pending" && orderCounts[record.sync_id] > 0) ? "bg-red-100" : "bg-green-100"}  transition-colors duration-150`}
                                    >
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="text-sm font-medium text-gray-900">{i + 1}</span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                                {record.channel || "-"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="text-sm text-gray-900 font-mono">
                                                {record.picklist_id || "-"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="text-sm text-gray-700 font-mono">
                                                {record.sync_id || "-"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${record.cutting_status === 'completed'
                                                ? 'bg-green-100 text-green-800'
                                                : record.cutting_status === 'pending'
                                                    ? 'bg-red-100 text-red-800'
                                                    : 'bg-yellow-100 text-yellow-800'
                                                }`}>
                                                {record.cutting_status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="text-sm text-gray-600">
                                                {new Date(record.createdAt).toLocaleString("en-US", {
                                                    year: "numeric",
                                                    month: "short",
                                                    day: "numeric",
                                                    hour: "2-digit",
                                                    minute: "2-digit",
                                                }) || "-"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="text-sm bg-purple-200 text-purple-900 h-10 w-10 flex justify-center items-center rounded-full   text-gray-700 font-mono">

                                                {orderCounts[record.sync_id] ?? (
                                                    <span className="text-gray-400">...</span>
                                                )}

                                            </span>
                                        </td>

                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center space-x-2">
                                                <Link
                                                    to={`/sync-records/${record.sync_id}/${record.picklist_id}/alter`}
                                                    className="inline-flex items-center px-3 py-1.5 bg-green-50 hover:bg-green-100 text-green-700 text-sm font-medium rounded-lg border border-green-200 transition-colors duration-200"
                                                >
                                                    <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2a3 3 0 00-3-3H5a3 3 0 00-3 3v2a3 3 0 003 3h12a3 3 0 003-3v-2a3 3 0 00-3-3h-1a3 3 0 01-3-3m0 6V9a3 3 0 016 0v3" />
                                                    </svg>
                                                    Generate Files
                                                </Link>
                                                <Link
                                                    to={`/tag/${record.sync_id}`}
                                                    className="inline-flex items-center px-3 py-1.5 bg-yellow-50 hover:bg-yellow-100 text-yellow-700 text-sm font-medium rounded-lg border border-yellow-200 transition-colors duration-200"
                                                >
                                                    <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                                                    </svg>
                                                    Generate Tag
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center">
                                        <div className="flex flex-col items-center justify-center">
                                            <svg className="w-16 h-16 text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 17v-2a3 3 0 00-3-3H5a3 3 0 00-3 3v2a3 3 0 003 3h12a3 3 0 003-3v-2a3 3 0 00-3-3h-1a3 3 0 01-3-3m0 6V9a3 3 0 016 0v3" />
                                            </svg>
                                            <h3 className="text-lg font-medium text-gray-900 mb-1">
                                                {syncLogData.length === 0 ? "No sync records found" : "No matching records"}
                                            </h3>
                                            <p className="text-gray-500 text-sm max-w-sm">
                                                {syncLogData.length === 0
                                                    ? "Get started by synchronizing your first picklist record."
                                                    : "Try adjusting your filters to see more results."}
                                            </p>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default AlterLog;