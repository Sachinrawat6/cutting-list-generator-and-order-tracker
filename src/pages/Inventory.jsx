import React, { useState, useEffect, useCallback } from 'react';
import { useGlobalContext } from '../context/PicklistRecordContext';
import axios from 'axios';

const Inventory = () => {
    const { syncLogData } = useGlobalContext();
    const [filteredData, setFilteredData] = useState([]);
    const [showAll, setShowAll] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [alterRecords, setAlterRecords] = useState([]);
    const [activeTab, setActiveTab] = useState('summary'); // 'summary' or 'details'

    const { colors, colorLoding } = useGlobalContext();


    // Filter data based on today's date
    useEffect(() => {
        const today = new Date();
        const todayString = today.toISOString().split('T')[0];

        const filtered = syncLogData.filter(item => {
            if (!item.createdAt) return false;
            const itemDate = new Date(item.createdAt).toISOString().split('T')[0];
            return showAll ? true : itemDate === todayString;
        });

        setFilteredData(filtered);
    }, [syncLogData, showAll]);



    // Memoize the API call function
    const getAlterRecords = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const payload = filteredData.map((r) => r.picklist_id);
            const response = await axios.post(
                "https://stylewise-backend-uqx8.onrender.com/api/v1/alter-style/picklist-id",
                payload
            );
            console.log("API response:", response.data?.data);
            console.log("sync logs", payload)

            setAlterRecords(response.data?.data)
        } catch (error) {
            setError("Failed to fetch alter styles");
            if (error.response) {
                console.error("Server error:", error.response.data);

            } else if (error.request) {
                console.error("No response received:", error.request);
            } else {
                console.error("Error:", error.message);
            }
        } finally {
            setLoading(false);
        }
    }, [filteredData]);

    // Separate useEffect for API call
    useEffect(() => {
        if (filteredData.length > 0) {
            getAlterRecords();
        }
    }, [filteredData, getAlterRecords]);

    // Format date for display
    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        const date = new Date(dateString);
        return date.toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    // Calculate summary statistics
    const pendingCount = alterRecords.filter(r => r.status?.toLowerCase() === 'pending');
    const completeCount = alterRecords.filter(r => r.status?.toLowerCase() === 'complete');
    const noAlterCount = filteredData.length - alterRecords.length;


    // *********************** update status ************************
    const updateStatus = async () => {
        try {

            const payload = pendingCount.map((r) => r.pick_list_id);
            const response = await axios.post("https://stylewise-backend-uqx8.onrender.com/api/v1/alter-style/update", {
                picklist_id: payload, status: "Complete"
            });
            console.log(response);

        } catch (error) {
            console.log("Failed to update status error :: ", error);
        }
    }


    // ******************** get matching color **************************

    const getMatchedColor = (styleNumber) => {
        return colors.find((c) => c.style_code === Number(styleNumber))?.color;
    }


    // ********************** CSV EXPORT FILE ********************************
    const exportInventoryCSV = async () => {
        if (pendingCount.length === 0) {
            alert("No styles found for update");
            return
        }
        const confirmed = window.confirm("Are you sure want to Download inventory file");
        if (!confirmed) return
        await updateStatus();

        try {

            // Define CSV headers
            const headers = "DropshipWarehouseId,Item SkuCode,InventoryAction,QtyIncludesBlocked,Qty,RackSpace,Last Purchase Price,Notes\n";

            // Convert data to CSV rows
            const csvRows = pendingCount.map(item =>
                `22784,${item.style_number}-${getMatchedColor(item.style_number)}-${item.alter_size},REMOVE,,1,${item?.rack_space},,`
            );

            // Combine headers and rows
            const csvContent = headers + csvRows.join("\n");

            // Create download link
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", "UpdateInStockQtyAnd_orLastPurchasePrice.csv");
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);

            window.location.reload();

        } catch (error) {
            console.error("Error exporting CSV:", error);
            setError("Failed to export inventory data");
        }
    };

    if (loading) {
        return <p className="mt-16 text-center animate-pulse text-xl"> Loading...</p>
    }

    return (
        <div className="container mx-auto px-4 py-8 mt-16">
            <div className="bg-white rounded-xl shadow-lg p-6">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6 pb-4 border-b border-gray-200">
                    <div>
                        <h2 className="text-2xl font-bold text-gray-800">Inventory Management</h2>
                        <p className="text-sm text-gray-600 mt-1">
                            Track and manage your inventory records
                        </p>
                    </div>

                    <div className="flex items-center space-x-4 mt-4 md:mt-0">
                        <span className="text-sm font-medium text-gray-600 bg-gray-100 py-1 px-3 rounded-full">
                            {new Date().toLocaleDateString('en-US', {
                                weekday: 'long',
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric'
                            })}
                        </span>


                        <button
                            onClick={() => setShowAll(!showAll)}
                            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${showAll
                                ? 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                                : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                                }`}
                        >
                            {showAll ? 'Show Today Only' : 'Show All Records'}
                        </button>
                    </div>
                </div>

                {/* Stats Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-100">
                        <div className="flex items-center">
                            <div className="rounded-full bg-blue-100 p-3 mr-4">
                                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-blue-800">Total Records</h3>
                                <p className="text-2xl font-bold text-gray-900">{filteredData.length}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-100">
                        <div className="flex items-center">
                            <div className="rounded-full bg-yellow-100 p-3 mr-4">
                                <svg className="w-6 h-6 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-yellow-800">Pending Alters</h3>
                                <p className="text-2xl font-bold text-gray-900">{pendingCount?.length}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-green-50 p-4 rounded-lg border border-green-100">
                        <div className="flex items-center">
                            <div className="rounded-full bg-green-100 p-3 mr-4">
                                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <div>
                                <h3 className="text-sm font-medium text-green-800">Completed Alters</h3>
                                <p className="text-2xl font-bold text-gray-900">{completeCount?.length}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Tab Navigation */}
                <div className="border-b border-gray-200 mb-6">
                    <nav className="-mb-px flex space-x-8">
                        <button
                            onClick={() => setActiveTab('summary')}
                            className={`py-4 px-1 text-sm font-medium border-b-2 ${activeTab === 'summary'
                                ? 'border-blue-500 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                        >
                            Summary View
                        </button>
                        <button
                            onClick={() => setActiveTab('details')}
                            className={`py-4 px-1 text-sm font-medium border-b-2 ${activeTab === 'details'
                                ? 'border-blue-500 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'}`}
                        >
                            Detailed View
                        </button>
                    </nav>
                </div>

                {/* Display error message */}
                {error && (
                    <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-6">
                        <div className="flex">
                            <div className="flex-shrink-0">
                                <svg className="h-5 w-5 text-red-400" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                                </svg>
                            </div>
                            <div className="ml-3">
                                <p className="text-sm text-red-700">{error}</p>
                            </div>
                        </div>
                    </div>
                )}

                {/* Display loading indicator */}
                {loading && (
                    <div className="flex justify-center items-center py-8 mb-6">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                        <span className="ml-3 text-gray-600">Loading alter records...</span>
                    </div>
                )}

                {/* Action Button */}
                <div className='flex flex-row-reverse mb-6'>
                    <button
                        onClick={exportInventoryCSV}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-md transition-colors duration-200 ease-in-out flex items-center">
                        <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        Generate Inventory File
                    </button>
                </div>

                {/* Content based on active tab */}
                {activeTab === 'summary' ? (
                    <div className="overflow-x-auto rounded-lg shadow">
                        <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                                <tr>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        #No
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Channel
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Picklist ID
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Created At
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Updated At
                                    </th>
                                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Status
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                                {filteredData.map((r, index) => (
                                    <tr key={index} className="hover:bg-gray-50 transition-colors duration-150">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                            {index + 1}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                            {r.channel}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                            {r.picklist_id}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                            {formatDate(r.createdAt)}
                                        </td>

                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${alterRecords.find((record) => record.pick_list_id === r.picklist_id)?.status.toLowerCase() === "complete"
                                                ? "bg-green-100 text-green-800"
                                                : "bg-gray-100 text-gray-800"}`}>
                                                {alterRecords.find((record) => record.pick_list_id === r.picklist_id)?.status.toLowerCase() === "complete" ? formatDate(alterRecords.find((record) => record.pick_list_id === r.picklist_id)?.updatedAt) : "-"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${alterRecords.find((record) => record.pick_list_id === r.picklist_id)?.status.toLowerCase() === "pending"
                                                ? "bg-yellow-100 text-yellow-800"
                                                : alterRecords.find((record) => record.pick_list_id === r.picklist_id)?.status.toLowerCase() === "complete"
                                                    ? "bg-green-100 text-green-800"
                                                    : "bg-gray-100 text-gray-800"}`}>
                                                {alterRecords.find((record) => record.pick_list_id === r.picklist_id)?.status || "No Alter"}
                                            </span>
                                        </td>

                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {filteredData.length === 0 && (
                            <div className="text-center py-8 text-gray-500 bg-white">
                                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <p className="mt-2 text-sm font-medium text-gray-900">No records found</p>
                                <p className="mt-1 text-sm text-gray-500">No {showAll ? '' : "today's"} inventory records available.</p>
                            </div>
                        )}

                        {filteredData.length > 0 && (
                            <div className="bg-gray-50 px-6 py-3 text-xs text-gray-700">
                                Showing {filteredData.length} {showAll ? 'records' : "today's records"}
                            </div>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Left table - Picklist Records */}
                        <div className="overflow-hidden rounded-lg shadow">
                            <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
                                <h3 className="text-sm font-medium text-gray-700">Picklist Records</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                #
                                            </th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Channel
                                            </th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Picklist ID
                                            </th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Created
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {filteredData.slice(0, 5).map((r, index) => (
                                            <tr key={index} className="hover:bg-gray-50 transition-colors duration-150">
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                    {index + 1}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                                    {r.channel}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                                    {r.picklist_id}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                                    {formatDate(r.createdAt)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {filteredData.length === 0 && (
                                <div className="text-center py-8 text-gray-500 bg-white">
                                    No picklist records found
                                </div>
                            )}
                            {filteredData.length > 5 && (
                                <div className="bg-gray-50 px-6 py-3 text-xs text-gray-700">
                                    Showing 5 of {filteredData.length} records
                                </div>
                            )}
                        </div>

                        {/* Right table - Alter Records */}
                        <div className="overflow-hidden rounded-lg shadow">
                            <div className="bg-gray-50 px-6 py-3 border-b border-gray-200">
                                <h3 className="text-sm font-medium text-gray-700">Alter Records</h3>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="min-w-full divide-y divide-gray-200">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                #
                                            </th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Style Number
                                            </th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Actual Size
                                            </th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Alter Size
                                            </th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Picklist ID
                                            </th>
                                            <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                                Status
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-200">
                                        {alterRecords.slice(0, 5).map((r, index) => (
                                            <tr key={index} className="hover:bg-gray-50 transition-colors duration-150">
                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                                                    {index + 1}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                                    {r.style_number}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                                    {r.actual_size}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                                    {r.alter_size}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                                                    {r.pick_list_id}
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${r.status?.toLowerCase() === "pending"
                                                        ? "bg-yellow-100 text-yellow-800"
                                                        : r.status?.toLowerCase() === "complete"
                                                            ? "bg-green-100 text-green-800"
                                                            : "bg-gray-100 text-gray-800"}`}>
                                                        {r.status}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            {alterRecords.length === 0 && (
                                <div className="text-center py-8 text-gray-500 bg-white">
                                    No alter records found
                                </div>
                            )}
                            {alterRecords.length > 5 && (
                                <div className="bg-gray-50 px-6 py-3 text-xs text-gray-700">
                                    Showing 5 of {alterRecords.length} records
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default Inventory;