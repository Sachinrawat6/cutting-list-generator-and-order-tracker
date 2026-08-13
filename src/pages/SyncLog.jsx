import axios from 'axios';
import { PulseLoader } from 'react-spinners';
import { useGlobalContext } from '../context/PicklistRecordContext';
import fetchOrdersFromNocoDbWithSyncId from '../utility/FetchFromNocoDbWithSynId';
import { Link } from 'react-router-dom';
import { useState, useEffect } from 'react';

const SyncLog = () => {
  // const { loading, syncLogData } = useGlobalContext();
  const [filteredData, setFilteredData] = useState([]);
  const [syncLogData, setSyncLogData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [channelFilter, setChannelFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // console.log(syncLogData);

  const fetchSyncLogData = async () => {
    setLoading(true);
    try {
      const response = await axios.get(
        `https://picklist-backend.onrender.com/api/v1/picklist-history`
      );
      setSyncLogData(response.data.data);
    } catch (error) {
      console.log('Failed to get synclog data error :: ', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSyncLogData();
  }, []);

  useEffect(() => {
    // Apply filters whenever syncLogData or filter values change
    let result = syncLogData;

    if (channelFilter) {
      result = result.filter((record) =>
        record.channel?.toLowerCase().includes(channelFilter.toLowerCase())
      );
    }

    if (dateFilter) {
      const filterDate = new Date(dateFilter).setHours(0, 0, 0, 0);
      result = result.filter((record) => {
        const recordDate = new Date(record.createdAt).setHours(0, 0, 0, 0);
        return recordDate === filterDate;
      });
    }

    setFilteredData(result);
  }, [syncLogData, channelFilter, dateFilter]);

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64 mt-15">
        <PulseLoader color="#2563EB" size={12} />
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-10 mt-15 container mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Sync Log</h1>
        <p className="mt-1 text-sm text-gray-600">
          Track all synchronized picklist records with MongoDB.
        </p>
      </div>

      {/* Filter Controls */}
      <div className="mb-6 bg-white p-4 rounded-lg shadow-sm border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="channel-filter"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Filter by Channel
            </label>

            <select
              onChange={(e) => setChannelFilter(e.target.value)}
              className="border border-gray-300 w-full bg-gray-100 py-2 px-4 rounded-md cursor-pointer outline-gray-300"
              value={channelFilter}
            >
              <option value="">Select Channel </option>
              <option value="Myntra">Myntra</option>
              <option value="Nykaa">Nykaa </option>
              <option value="Ajio">Ajio </option>
              <option value="Tatacliq">Tatacliq </option>
              <option value="Shopify">Shopify </option>
            </select>
          </div>
          <div>
            <label htmlFor="date-filter" className="block text-sm font-medium text-gray-700 mb-1">
              Filter by Date
            </label>
            <input
              type="date"
              id="date-filter"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="w-full px-3 py-2 border bg-gray-100 border-gray-300 rounded-md cursor-pointer focus:outline-none focus:ring-blue-500 focus:border-blue-500"
            />
            {dateFilter && (
              <button
                onClick={() => setDateFilter('')}
                className="mt-2 text-sm text-blue-600 hover:text-blue-800"
              >
                Clear date filter
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="bg-white shadow-md rounded-lg overflow-hidden ring-1 ring-gray-200">
        <table className="min-w-full divide-y divide-gray-200 text-sm">
          <thead className="bg-gray-100">
            <tr>
              <th className="text-left font-medium text-gray-700 px-6 py-3">#</th>
              <th className="text-left font-medium text-gray-700 px-6 py-3">Channel</th>
              <th className="text-left font-medium text-gray-700 px-6 py-3">Picklist ID</th>
              <th className="text-left font-medium text-gray-700 px-6 py-3">Sync ID</th>
              <th className="text-left font-medium text-gray-700 px-6 py-3">Created At</th>
              <th className="text-left font-medium text-gray-700 px-6 py-3">Action </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {filteredData.length > 0 ? (
              filteredData.map((record, i) => (
                <tr key={record.id || i} className="hover:bg-gray-50 transition">
                  <td className="px-6 py-4 text-gray-900">{i + 1}</td>
                  <td className="px-6 py-4 text-gray-700">{record.channel || '-'}</td>
                  <td className="px-6 py-4 text-gray-700">{record.picklist_id || '-'}</td>
                  <td className="px-6 py-4 text-gray-700">{record.sync_id || '-'}</td>
                  <td className="px-6 py-4 text-gray-700">
                    {new Date(record.createdAt).toLocaleString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    }) || '-'}
                  </td>
                  <td className="flex gap-2 items-center p-2">
                    <Link
                      to={`/sync-records/${record.sync_id}/${record.picklist_id}/cutting`}
                      className=" bg-green-100 py-2 px-4  rounded-md shadow-xs hover:bg-green-200 hover:text-green-900 duration-75 ease-in text-green-800"
                    >
                      Generate Files
                    </Link>
                    <Link
                      to={`/tag/${record.sync_id}`}
                      className=" bg-yellow-100 py-2 px-4  rounded-md shadow-xs hover:bg-yellow-200 hover:text-yellow-900 duration-75 ease-in text-yellow-800"
                    >
                      Generate Tag
                    </Link>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={6} className="text-center py-6 text-gray-500 italic">
                  {syncLogData.length === 0
                    ? 'No sync records found.'
                    : 'No records match your filters.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default SyncLog;
