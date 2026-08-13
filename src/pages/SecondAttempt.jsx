import React, { useEffect, useState } from "react";
import axios from "axios";

const SecondAttempt = () => {
    const [loadingPicklist, setLoadingPicklist] = useState(false);
    const [loadingDate, setLoadingDate] = useState(false);
    const [loadingRange, setLoadingRange] = useState(false);
    const [employeeLoading, setEmployeeLoading] = useState(false);

    const [picklistId, setPicklistId] = useState("");
    const [date, setDate] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");

    const [records, setRecords] = useState([]);
    const [report, setReport] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [error, setError] = useState("");


    // const BASE_URL = "http://localhost:5000/api/v1";
    const EMP_URL = "https://fastapi.qurvii.com/getUsers";
    const BASE_URL = "https://picklist-backend.onrender.com/api/v1"



    // ******************************** get employees ***********************

    const getEmployeeId = async () => {
        setEmployeeLoading(true)
        try {
            const response = await axios.get(EMP_URL);
            const data = response?.data?.data;
            setEmployees(data);
        } catch (error) {
            console.error(`Failed to fetch employee id eror :: ${error}`);
        }
        finally {
            setEmployeeLoading(false);
        }
    }

    useEffect(() => {
        getEmployeeId();
    }, []);

    // ******************* generate reports *************************
    const generateReAttemptReports = async (data) => {
        if (data.length === 0) {
            alert("Atleast one picklist id required for generate reprot");
            return;
        }
        try {
            const response = await axios.post(`${BASE_URL}/picklist-responses/report`, {
                picklist_ids: data
            });
            const res = response?.data?.data;
            console.log("Picklist responses", res);
            setReport(res)
        } catch (error) {
            console.log(`Failed to generate re-attempt report error :: ${error}`);
        }
    }


    // ===========================
    // Fetch by Picklist ID
    // ===========================
    const fetchByPicklistId = async () => {
        if (!picklistId) return setError("Picklist ID is required");

        try {
            setLoadingPicklist(true);
            setError("");
            setRecords([]);

            console.log('Fetching by picklist ID:', picklistId);
            const res = await axios.get(`${BASE_URL}/second_attempt/${picklistId}`);
            console.log('Picklist response:', res.data);
            const data = res?.data?.data || [];
            setRecords(data);
            const picklist_ids = data.map((r) => r.picklist_id);
            await generateReAttemptReports(picklist_ids);
        } catch (err) {
            console.error('Picklist fetch error:', err);
            const errorMessage = err.response?.data?.message || "Failed to fetch by Picklist ID";
            setError(errorMessage);
        } finally {
            setLoadingPicklist(false);
        }
    };

    // ===========================
    // Fetch by Single Date
    // ===========================
    const fetchBySingleDate = async () => {
        if (!date) return setError("Please select a date");

        try {
            setLoadingDate(true);
            setError("");
            setRecords([]);

            console.log('Fetching by date:', date);
            const res = await axios.get(
                `${BASE_URL}/second_attempt/date_filter?date=${date}`
            );
            const data = res?.data?.data || [];
            console.log("Second attempt records", data)
            setRecords(data);
            const picklist_ids = data.map((r) => r.picklist_id);
            await generateReAttemptReports(picklist_ids);
        } catch (err) {
            console.error('Date fetch error:', err);
            const errorMessage = err.response?.data?.message || "Failed to fetch by single date";
            setError(errorMessage);
        } finally {
            setLoadingDate(false);
        }
    };

    // ===========================
    // Fetch by Date Range
    // ===========================
    const fetchByDateRange = async () => {
        if (!startDate || !endDate)
            return setError("Start date and End date are required");

        try {
            setLoadingRange(true);
            setError("");
            setRecords([]);

            console.log('Fetching by date range:', { startDate, endDate });
            const res = await axios.get(
                `${BASE_URL}/second_attempt/date_filter?start=${startDate}&end=${endDate}`
            );
            console.log('Date range response:', res.data);
            const data = res?.data?.data || [];
            setRecords(data);
            const picklist_ids = data.map((r) => r.picklist_id);
            await generateReAttemptReports(picklist_ids);
        } catch (err) {
            console.error('Date range fetch error:', err);
            const errorMessage = err.response?.data?.message || "Failed to fetch by date range";
            setError(errorMessage);
        } finally {
            setLoadingRange(false);
        }
    };

    // Clear all filters
    const clearFilters = () => {
        setPicklistId("");
        setDate("");
        setStartDate("");
        setEndDate("");
        setRecords([]);
        setError("");
    };


    // ************************ get employee  ***************************

    const getEmployee = (data, PICKLIST_ID) => {
        const matching_picklist = data.find((r) => r.picklist_id === Number(PICKLIST_ID));
        let id = matching_picklist?.employee_id;
        let name = employees.find((e) => e.id === id)?.user_name?.split(" / ")[0] || "UNKNOWN"
        return { id, name }
    }

    //  ****************** get work Efficiency *****************************
    const getEfficiency = (data, PICKLIST_ID) => {
        const matching_picklist = data.find((p) => p.picklist_id === Number(PICKLIST_ID));
        if (!matching_picklist) return { firstAttempEfficiency: 0, SecondAttemptEfficiency: 0 };

        const expectedToFound = matching_picklist?.records
            .filter((r) => !r.rackSpace?.toLowerCase()?.includes("virtual")) || [];

        const firstAttemptFound = matching_picklist?.FirstAttemptFound || 0;
        const secondAttemptFound = matching_picklist?.SecondAttemptFound || 0;

        const totalExpected = expectedToFound.length;

        // First attempt efficiency (%) = found / expected
        const firstAttempEfficiency =
            totalExpected === 0 ? 0 : (firstAttemptFound / totalExpected) * 100;

        // Second attempt efficiency (%) = (expected - firstAttemptFound) / secondAttemptFound
        let SecondAttemptEfficiency = 0;
        if (secondAttemptFound > 0) {
            SecondAttemptEfficiency =
                ((totalExpected - firstAttemptFound) / secondAttemptFound) * 100;
        }

        return { firstAttempEfficiency, SecondAttemptEfficiency };
    };



    console.log("second attempt efi ", getEfficiency(report, 44362)?.SecondAttemptEfficiency)
    console.log("first attempt efi", getEfficiency(report, 44362)?.firstAttempEfficiency)


    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 mt-10 p-6">
            {/* Header */}
            <div className="mb-8">
                <div className="flex justify-between items-start">
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 mb-2">
                            Second Attempt Records
                        </h1>
                        <p className="text-slate-600 text-lg">
                            Search and filter through second attempt records with multiple criteria
                        </p>
                    </div>
                    <div className="flex flex-col items-end space-y-2">
                        <span className="bg-blue-500 text-white px-4 py-2 rounded-full text-sm font-semibold shadow-sm">
                            {records.length} records found
                        </span>
                        <button
                            onClick={clearFilters}
                            className="bg-white text-slate-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-slate-50 border border-slate-300 transition-all duration-200 flex items-center shadow-sm hover:shadow"
                        >
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            Clear All
                        </button>
                    </div>
                </div>
            </div>

            {/* Search Cards Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 mb-8">
                {/* Picklist ID Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all duration-300">
                    <div className="flex items-center mb-4">
                        <div className="w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center mr-4">
                            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-slate-900">Picklist ID</h2>
                            <p className="text-slate-500 text-sm">Search by specific picklist identifier</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <input
                            type="number"
                            placeholder="Enter Picklist ID"
                            value={picklistId}
                            onChange={(e) => setPicklistId(e.target.value)}
                            className="flex-1 px-4 py-3 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all duration-200"
                        />
                        <button
                            onClick={fetchByPicklistId}
                            disabled={loadingPicklist}
                            className="px-6 bg-blue-600 text-white py-3 rounded-xl font-semibold hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center min-w-[120px] shadow-sm hover:shadow"
                        >
                            {loadingPicklist ? (
                                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            ) : (
                                <>
                                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                    Search
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Single Date Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all duration-300">
                    <div className="flex items-center mb-4">
                        <div className="w-12 h-12 bg-green-50 rounded-xl flex items-center justify-center mr-4">
                            <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-slate-900">Single Date</h2>
                            <p className="text-slate-500 text-sm">Search records from a specific date</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="flex-1 px-4 py-3 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-200"
                        />
                        <button
                            onClick={fetchBySingleDate}
                            disabled={loadingDate}
                            className="px-6 bg-green-600 text-white py-3 rounded-xl font-semibold hover:bg-green-700 disabled:bg-green-400 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center min-w-[120px] shadow-sm hover:shadow"
                        >
                            {loadingDate ? (
                                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                            ) : (
                                <>
                                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                    Search
                                </>
                            )}
                        </button>
                    </div>
                </div>

                {/* Date Range Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all duration-300">
                    <div className="flex items-center mb-4">
                        <div className="w-12 h-12 bg-purple-50 rounded-xl flex items-center justify-center mr-4">
                            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-slate-900">Date Range</h2>
                            <p className="text-slate-500 text-sm">Search records between two dates</p>
                        </div>
                    </div>
                    <div className="space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">Start Date</label>
                                <input
                                    type="date"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                    className="w-full px-4 py-3 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-200"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">End Date</label>
                                <input
                                    type="date"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                    className="w-full px-4 py-3 text-base border border-slate-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-all duration-200"
                                />
                            </div>
                        </div>
                        <button
                            onClick={fetchByDateRange}
                            disabled={loadingRange}
                            className="w-full bg-purple-600 text-white py-3 rounded-xl font-semibold hover:bg-purple-700 disabled:bg-purple-400 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center shadow-sm hover:shadow"
                        >
                            {loadingRange ? (
                                <>
                                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Searching...
                                </>
                            ) : (
                                <>
                                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                    Search Range
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* Error Message */}
            {error && (
                <div className="mb-6 bg-red-50 border border-red-200 rounded-2xl p-4">
                    <div className="flex items-center">
                        <div className="flex-shrink-0">
                            <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                        <div className="ml-3">
                            <h3 className="text-sm font-medium text-red-800">Error</h3>
                            <div className="mt-1 text-sm text-red-700">
                                <p>{error}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Results Section */}
            {records.length > 0 ? (
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                        <div className="flex justify-between items-center">
                            <h3 className="text-lg font-semibold text-slate-900">Search Results</h3>
                            <span className="bg-slate-200 text-slate-700 px-3 py-1 rounded-full text-sm font-medium">
                                {records.length} records
                            </span>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
                            <h3 className="text-lg font-semibold text-slate-900">Records Report</h3>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-slate-50 border-b border-slate-200">
                                    <tr>
                                        <th rowSpan="2" className="px-4 py-3  border-gray-300 text-left text-xs font-semibold text-slate-700 uppercase tracking-wider border-r">
                                            Picklist ID
                                        </th>

                                        <th colSpan="3" className="px-4 py-2 border-gray-300  text-center text-xs font-semibold text-slate-700 uppercase tracking-wider border-r bg-blue-50">
                                            First Attempt
                                        </th>

                                        <th colSpan="3" className="px-4 py-2 border-gray-300  text-center text-xs font-semibold text-slate-700 uppercase tracking-wider border-r bg-green-50">
                                            Second Attempt
                                        </th>

                                        <th colSpan="3" className="px-4 py-2  border-gray-300 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider bg-purple-50 border-r">
                                            Total Summary
                                        </th>
                                        <th colSpan="3" className="px-4 py-2  border-gray-300 text-center text-xs font-semibold text-slate-700 uppercase tracking-wider bg-orange-50">
                                            Efficiency
                                        </th>
                                    </tr>
                                    <tr>
                                        {/* First Attempt */}
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">Found</th>
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">Alter</th>
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">Cutting</th>


                                        {/* Second Attempt */}
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">Found</th>
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">Alter</th>
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">Cutting</th>


                                        {/* Total Summary */}
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">Found</th>
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">Alter</th>
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600">Cutting</th>

                                        {/* Work Efficiency  */}
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">1st Attempt</th>
                                        <th className="px-4 py-2 text-xs font-medium text-slate-600 border-r border-gray-200">2nd Attempt</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-slate-200">
                                    {report.map((r, index) => (
                                        <tr key={r.records[0]?._id} className="hover:bg-slate-50 transition-colors">
                                            {/* Picklist ID */}
                                            <td className="px-4 py-3 border-r border-gray-200">
                                                <span className="text-sm font-semibold text-blue-600">
                                                    {r.picklist_id}
                                                </span>
                                            </td>

                                            {/* First Attempt */}
                                            <td className="px-4 py-3 text-center border-r border-gray-200">
                                                <span className="text-sm text-slate-900">{r.FirstAttemptFound}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center border-r border-gray-200">
                                                <span className="text-sm text-slate-900">{r.AlterFirstAttempt}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center border-r border-gray-200">
                                                <span className="text-sm text-slate-900">{r.CuttingFirstAttempt}</span>
                                            </td>

                                            {/* Second Attempt */}
                                            <td className="px-4 py-3 text-center border-r border-gray-200">
                                                <span className="text-sm text-slate-900">{r.SecondAttemptFound}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center border-r border-gray-200">
                                                <span className="text-sm text-slate-900">{r.AlterSecondAttempt}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center border-r border-gray-200">
                                                <span className="text-sm text-slate-900">{r.CuttingSecondAttempt}</span>
                                            </td>

                                            {/* Total Summary */}
                                            <td className="px-4 py-3 text-center border-r border-gray-200">
                                                <span className="text-sm font-semibold text-green-600">{r.totalFound}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center border-r border-gray-200">
                                                <span className="text-sm font-semibold text-orange-600">{r.totalAlter}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="text-sm font-semibold text-red-600">{r.totalCutting}</span>
                                            </td>

                                            {/* Efficiency  */}
                                            <td className="px-4 py-3 text-center border-l border-gray-200" >

                                                <div className="flex flex-col gap-2">
                                                    <span className="text-sm font-semibold text-teal-600">Employee: ({getEmployee(records, r.picklist_id)?.name})</span>
                                                    <span className="text-sm font-semibold text-orange-600"> Efficiency 0</span>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>


                </div>
            ) : (
                !error && (
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-12 text-center">
                        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-10 h-10 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        </div>
                        <h3 className="text-xl font-semibold text-slate-900 mb-2">No records found</h3>
                        <p className="text-slate-600 max-w-md mx-auto">
                            Start by searching with Picklist ID, specific date, or date range to view records.
                        </p>
                    </div>
                )
            )}
        </div>
    );
};

export default SecondAttempt;