// import React, { useEffect, useState } from 'react';
// import { Pencil, Trash2, Plus, X, Save, Download, RefreshCw } from 'lucide-react';
// import { fetchstyleDetailsFromGoogleSheet } from '../services/googleSheet.service';
// import axios from 'axios';

// const EmergencyCuttingList = () => {
//   const [loading, setLoading] = useState(false);
//   const [selectedChannel, setChannel] = useState('');
//   const [selectedSize, setSelectedSize] = useState('');
//   const [savedStyles, setSavedStyles] = useState([]);
//   const [styleNumber, setStyleNumber] = useState('');
//   const [editingId, setEditingId] = useState(null);
//   const [googleSheetDetails, setGoogleSheetDetails] = useState([]);
//   const [editFormData, setEditFormData] = useState({
//     styleNumber: '',
//     size: '',
//     channel: '',
//   });

//   // Progress bar states
//   const [syncProgress, setSyncProgress] = useState(0);
//   const [isSyncing, setIsSyncing] = useState(false);
//   const [syncStatus, setSyncStatus] = useState('');

//   const fetchGoogleSheetRecords = async () => {
//     setLoading(true);
//     try {
//       const data = await fetchstyleDetailsFromGoogleSheet();
//       setGoogleSheetDetails(data);
//     } catch (error) {
//       console.error('Failed to fetch googlesheet data error :: ', error);
//     } finally {
//       setLoading(false);
//     }
//   };

//   const fetchLocalStorageStyles = () => {
//     const data = JSON.parse(localStorage.getItem('quick_cutting')) || [];
//     // Sort by timestamp (newest first) if timestamps exist, otherwise reverse array
//     const sortedData = Array.isArray(data)
//       ? data.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
//       : [];
//     setSavedStyles(sortedData);
//   };

//   useEffect(() => {
//     fetchLocalStorageStyles();
//     fetchGoogleSheetRecords();
//   }, []);

//   const handleSubmit = (e) => {
//     e.preventDefault();

//     if (!styleNumber || !selectedSize || !selectedChannel) {
//       alert('Please fill all fields');
//       return;
//     }

//     const existingData = JSON.parse(localStorage.getItem('quick_cutting')) || [];

//     const newRecord = {
//       id: Date.now(),
//       styleNumber: Number(styleNumber),
//       size: selectedSize,
//       channel: selectedChannel,
//       timestamp: Date.now(),
//     };

//     const updatedData = [newRecord, ...existingData];
//     localStorage.setItem('quick_cutting', JSON.stringify(updatedData));

//     // Reset form
//     setStyleNumber('');
//     setSelectedSize('');
//     setChannel('');

//     fetchLocalStorageStyles();
//   };

//   const handleDelete = (id) => {
//     if (window.confirm('Are you sure you want to delete this record?')) {
//       const existingData = JSON.parse(localStorage.getItem('quick_cutting')) || [];
//       const updatedData = existingData.filter((record) => record.id !== id);
//       localStorage.setItem('quick_cutting', JSON.stringify(updatedData));
//       fetchLocalStorageStyles();

//       if (editingId === id) {
//         setEditingId(null);
//         setEditFormData({ styleNumber: '', size: '', channel: '' });
//       }
//     }
//   };

//   const handleEdit = (record) => {
//     setEditingId(record.id);
//     setEditFormData({
//       styleNumber: record.styleNumber,
//       size: record.size,
//       channel: record.channel,
//     });
//   };

//   const handleUpdate = (id) => {
//     if (!editFormData.styleNumber || !editFormData.size || !editFormData.channel) {
//       alert('Please fill all fields');
//       return;
//     }

//     const existingData = JSON.parse(localStorage.getItem('quick_cutting')) || [];
//     const updatedData = existingData.map((record) =>
//       record.id === id
//         ? {
//             ...record,
//             styleNumber: Number(editFormData.styleNumber),
//             size: editFormData.size,
//             channel: editFormData.channel,
//             timestamp: Date.now(), // Update timestamp to bring it to top
//           }
//         : record
//     );

//     // Sort again to bring updated record to top
//     const sortedData = updatedData.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

//     localStorage.setItem('quick_cutting', JSON.stringify(sortedData));
//     setEditingId(null);
//     setEditFormData({ styleNumber: '', size: '', channel: '' });
//     fetchLocalStorageStyles();
//   };

//   const handleCancelEdit = () => {
//     setEditingId(null);
//     setEditFormData({ styleNumber: '', size: '', channel: '' });
//   };

//   const matchedData = (styleNumber) => {
//     const data = googleSheetDetails.find((rec) => rec.style_number === Number(styleNumber));
//     return data;
//   };

//   // sync records to nocodb with progress
//   const syncOrdersToFastApi = async () => {
//     if (!savedStyles.length) {
//       alert('No orders found to sync');
//       return;
//     }

//     setIsSyncing(true);
//     setSyncProgress(0);
//     setSyncStatus('Preparing orders for sync...');

//     try {
//       // Step 1: Prepare payload (20%)
//       setSyncProgress(20);
//       setSyncStatus('Processing order data...');

//       const payload = savedStyles.map((order) => ({
//         channel: order.channel || '',
//         style_number: Number(order.styleNumber),
//         size: order.size || '',
//         color: matchedData(order.styleNumber)?.color || 'Other',
//         status: '',
//         found_in_inventory: false,
//       }));

//       // Step 2: Sending to API (40%)
//       setSyncProgress(40);
//       setSyncStatus('Sending data to server...');

//       //   ------------------------------ SEND TO FAST API ------------------------------
//       const apiUrl = 'https://fastapi.qurvii.com/sync-orders';
//       const response = await axios.post(apiUrl, payload, {
//         headers: { 'Content-Type': 'application/json' },
//         onUploadProgress: (progressEvent) => {
//           const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
//           // Update progress between 40-60% based on upload
//           setSyncProgress(40 + percentCompleted * 0.2);
//         },
//       });

//       // Step 3: Processing response (60%)
//       setSyncProgress(60);
//       setSyncStatus('Processing server response...');

//       const result = response?.data?.all_orders || [];

//       // Step 4: Generating CSV (80%)
//       setSyncProgress(80);
//       setSyncStatus('Generating QR code sheet...');

//       console.log('response', result);

//       // Step 5: Complete (100%)
//       setSyncProgress(100);
//       setSyncStatus('Sync completed successfully!');

//       // Reset progress after 2 seconds
//       setTimeout(() => {
//         setIsSyncing(false);
//         setSyncProgress(0);
//         setSyncStatus('');
//       }, 2000);

//       return result;
//     } catch (err) {
//       console.log('Failed to sync orders', err);
//       setSyncStatus('Sync failed! Please try again.');
//       setSyncProgress(0);

//       // Reset syncing state after 2 seconds
//       setTimeout(() => {
//         setIsSyncing(false);
//         setSyncStatus('');
//       }, 2000);

//       alert('Failed to sync orders. Please try again.');
//     }
//   };

//   const downloadQRCodeSheet = async () => {
//     const data = await syncOrdersToFastApi();

//     if (!data || data.length === 0) {
//       return;
//     }

//     setIsSyncing(true);
//     setSyncStatus('Downloading CSV file...');
//     setSyncProgress(90);

//     const headers = [
//       'Channel',
//       'Style Number',
//       'Size',
//       'Color',
//       'Brand',
//       'Date',
//       'Pattern#',
//       'Style Type',
//       'Style Name',
//       'Style 1',
//       'Style 2',
//       'Accessory 1',
//       'Accessory 2',
//       'Wash Care',
//       '(Do not touch) Order Id',
//       'image 100x100 qr image',
//     ];

//     const csvRows = [headers.join(',')];

//     data.forEach((order) => {
//       const row = [
//         `"${order.channel || 'NA'}"`,
//         `"${order.style_number || ''}"`,
//         `"${order.size || ''}"`,
//         `"${matchedData(order.style_number)?.color || 'Other'}"`,
//         `(${order.style_number?.toString()?.startsWith('24') ? 'Qurvii Desi' : 'Qurvii'})`,
//         `"${order.created_at || new Date().toLocaleString()}"`,
//         `"${matchedData(order.style_number)?.pattern_number || 'NA'}"`,
//         `"${matchedData(order.style_number)?.style_type || 'NA'}"`,
//         `"${matchedData(order.style_number)?.style_name || 'Qurvii Products'}"`,
//         `""`,
//         `"${matchedData(order.style_number)?.style_2 || ''}"`,
//         `${matchedData(order.style_number)?.accessory1 || ''}`,
//         `${matchedData(order.style_number)?.accessory2 || ''}`,
//         `"${matchedData(order.style_number)?.wash_care || ''}"`,
//         `"${order.order_id || ''}"`,
//         `"https://quickchart.io/qr?text=${order.order_id || ''}"`,
//       ];
//       csvRows.push(row.join(','));
//     });

//     const csvContent = csvRows.join('\n');
//     const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
//     const url = URL.createObjectURL(blob);

//     const link = document.createElement('a');
//     link.href = url;
//     link.setAttribute('download', `QR_CODE_SHEET_${new Date().toISOString().split('T')[0]}.csv`);
//     document.body.appendChild(link);
//     link.click();
//     document.body.removeChild(link);

//     setSyncProgress(100);
//     setSyncStatus('Download complete!');

//     setTimeout(() => {
//       setIsSyncing(false);
//       setSyncProgress(0);
//       setSyncStatus('');
//     }, 2000);
//   };

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-gradient-to-br mt-10 from-gray-50 to-gray-100 flex items-center justify-center">
//         <div className="text-center">
//           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
//           <p className="mt-4 text-gray-600 animate-pulse">Loading Google Sheet data...</p>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div className="min-h-screen bg-gradient-to-br mt-10 from-gray-50 to-gray-100 py-8 px-4">
//       <div className="max-w-7xl mx-auto">
//         {/* Progress Bar Section */}
//         {isSyncing && (
//           <div className="mb-6 bg-white rounded-lg shadow-xs p-4 animate-slideDown">
//             <div className="flex items-center justify-between mb-2">
//               <div className="flex items-center gap-2">
//                 <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
//                 <span className="text-sm font-medium text-gray-700">{syncStatus}</span>
//               </div>
//               <span className="text-sm font-semibold text-blue-600">{syncProgress}%</span>
//             </div>
//             <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
//               <div
//                 className="bg-gradient-to-r from-blue-600 to-blue-700 h-2.5 rounded-full transition-all duration-500 ease-out"
//                 style={{ width: `${syncProgress}%` }}
//               >
//                 <div className="absolute top-0 left-0 h-full w-full bg-white opacity-30 animate-shimmer"></div>
//               </div>
//             </div>
//             <p className="text-xs text-gray-500 mt-2">
//               {syncProgress < 100
//                 ? 'Please wait while we process your request...'
//                 : 'Process completed!'}
//             </p>
//           </div>
//         )}

//         <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
//           {/* Left Side - Form */}
//           <div className="lg:col-span-1">
//             <div className="bg-white rounded-xl shadow-xs p-6 sticky top-8">
//               <div className="flex items-center gap-2 mb-6">
//                 <Plus className="w-5 h-5 text-blue-600" />
//                 <h2 className="text-xl font-semibold text-gray-800">Add New Record</h2>
//               </div>

//               <form onSubmit={handleSubmit} className="space-y-4">
//                 <div>
//                   <label className="block text-sm font-medium text-gray-700 mb-1">Channel *</label>
//                   <select
//                     value={selectedChannel}
//                     onChange={(e) => setChannel(e.target.value)}
//                     className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors bg-white"
//                     required
//                     disabled={isSyncing}
//                   >
//                     <option value="">Select Channel</option>
//                     {[
//                       'Myntra',
//                       'Nykaa',
//                       'Shopify',
//                       'ShoppersStop',
//                       'Tatacliq',
//                       'Ajio',
//                       'Production',
//                       'Sample',
//                     ].map((channel) => (
//                       <option value={channel} key={channel}>
//                         {channel}
//                       </option>
//                     ))}
//                   </select>
//                 </div>

//                 <div>
//                   <label className="block text-sm font-medium text-gray-700 mb-1">
//                     Style Number *
//                   </label>
//                   <input
//                     type="number"
//                     value={styleNumber}
//                     onChange={(e) => setStyleNumber(e.target.value)}
//                     placeholder="Enter Style Number..."
//                     className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
//                     required
//                     disabled={isSyncing}
//                   />
//                 </div>

//                 <div>
//                   <label className="block text-sm font-medium text-gray-700 mb-1">Size *</label>
//                   <select
//                     value={selectedSize}
//                     onChange={(e) => setSelectedSize(e.target.value)}
//                     className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors bg-white"
//                     required
//                     disabled={isSyncing}
//                   >
//                     <option value="">Select Size</option>
//                     {['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'].map((size) => (
//                       <option value={size} key={size}>
//                         {size}
//                       </option>
//                     ))}
//                   </select>
//                 </div>

//                 <button
//                   type="submit"
//                   disabled={isSyncing}
//                   className={`w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 transform hover:scale-[1.02] focus:ring-4 focus:ring-blue-300 ${
//                     isSyncing
//                       ? 'opacity-50 cursor-not-allowed hover:scale-100'
//                       : 'hover:from-blue-700 hover:to-blue-800'
//                   }`}
//                 >
//                   Add to List
//                 </button>
//               </form>
//             </div>
//           </div>

//           {/* Right Side - Table */}
//           <div className="lg:col-span-2">
//             <div className="bg-white rounded-xl shadow-xs overflow-hidden">
//               <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
//                 <div className="flex items-center justify-between">
//                   <div>
//                     <h2 className="text-xl font-semibold text-gray-800">Cutting List Records</h2>
//                     <p className="text-sm text-gray-600 mt-1">
//                       Total Records: {savedStyles.length} • Latest records shown first
//                     </p>
//                   </div>
//                   <div className="flex gap-2 items-center">
//                     <button
//                       onClick={downloadQRCodeSheet}
//                       disabled={isSyncing || savedStyles.length === 0}
//                       className={`flex items-center gap-2 bg-gradient-to-r cursor-pointer from-green-600 to-green-700 text-white font-semibold py-2.5 px-6 rounded-lg transition-all duration-200 ${
//                         isSyncing || savedStyles.length === 0
//                           ? 'opacity-50 cursor-not-allowed'
//                           : 'hover:from-green-700 hover:to-green-800 hover:scale-[1.02]'
//                       }`}
//                     >
//                       {isSyncing ? (
//                         <>
//                           <RefreshCw className="w-4 h-4 animate-spin" />
//                           Syncing...
//                         </>
//                       ) : (
//                         <>
//                           <Download className="w-4 h-4" />
//                           Sync & Download
//                         </>
//                       )}
//                     </button>
//                     <button
//                       onClick={() => {
//                         window.location.href = 'https://sachinrawat6.github.io/QrCode/';
//                       }}
//                       disabled={isSyncing || savedStyles.length === 0}
//                       className={`flex items-center gap-2 bg-gradient-to-r cursor-pointer from-blue-600 to-purple-700 text-white font-semibold py-2.5 px-6 rounded-lg transition-all duration-200 ${
//                         isSyncing || savedStyles.length === 0
//                           ? 'opacity-50 cursor-not-allowed'
//                           : 'hover:from-blue-700 hover:to-blue-800 hover:scale-[1.02]'
//                       }`}
//                     >
//                       <Download className="w-4 h-4" />
//                       Generate QrCodes
//                     </button>
//                   </div>
//                 </div>
//               </div>

//               <div className="overflow-x-auto">
//                 <table className="w-full">
//                   <thead className="bg-gray-100">
//                     <tr>
//                       <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
//                         #
//                       </th>
//                       <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
//                         Style Number
//                       </th>
//                       <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
//                         Size
//                       </th>
//                       <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
//                         Channel
//                       </th>
//                       <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
//                         Actions
//                       </th>
//                     </tr>
//                   </thead>
//                   <tbody className="divide-y divide-gray-200">
//                     {savedStyles.length > 0 ? (
//                       savedStyles.map((record, index) => (
//                         <tr key={record.id || index} className="hover:bg-gray-50 transition-colors">
//                           <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
//                             {index + 1}
//                           </td>

//                           {editingId === record.id ? (
//                             // Edit Mode
//                             <>
//                               <td className="px-6 py-4 whitespace-nowrap">
//                                 <input
//                                   type="number"
//                                   value={editFormData.styleNumber}
//                                   onChange={(e) =>
//                                     setEditFormData({
//                                       ...editFormData,
//                                       styleNumber: e.target.value,
//                                     })
//                                   }
//                                   className="w-24 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
//                                   disabled={isSyncing}
//                                 />
//                               </td>
//                               <td className="px-6 py-4 whitespace-nowrap">
//                                 <select
//                                   value={editFormData.size}
//                                   onChange={(e) =>
//                                     setEditFormData({ ...editFormData, size: e.target.value })
//                                   }
//                                   className="w-20 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
//                                   disabled={isSyncing}
//                                 >
//                                   {[
//                                     'XXS',
//                                     'XS',
//                                     'S',
//                                     'M',
//                                     'L',
//                                     'XL',
//                                     '2XL',
//                                     '3XL',
//                                     '4XL',
//                                     '5XL',
//                                   ].map((size) => (
//                                     <option value={size} key={size}>
//                                       {size}
//                                     </option>
//                                   ))}
//                                 </select>
//                               </td>
//                               <td className="px-6 py-4 whitespace-nowrap">
//                                 <select
//                                   value={editFormData.channel}
//                                   onChange={(e) =>
//                                     setEditFormData({ ...editFormData, channel: e.target.value })
//                                   }
//                                   className="w-28 px-2 py-1 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500"
//                                   disabled={isSyncing}
//                                 >
//                                   {[
//                                     'Myntra',
//                                     'Nykaa',
//                                     'Shopify',
//                                     'ShoppersStop',
//                                     'Tatacliq',
//                                     'Ajio',
//                                     'Production',
//                                     'Sample',
//                                   ].map((channel) => (
//                                     <option value={channel} key={channel}>
//                                       {channel}
//                                     </option>
//                                   ))}
//                                 </select>
//                               </td>
//                               <td className="px-6 py-4 whitespace-nowrap">
//                                 <div className="flex gap-2">
//                                   <button
//                                     onClick={() => handleUpdate(record.id)}
//                                     className="text-green-600 hover:text-green-800 p-1 rounded hover:bg-green-50 transition-colors"
//                                     title="Save"
//                                     disabled={isSyncing}
//                                   >
//                                     <Save className="w-4 h-4" />
//                                   </button>
//                                   <button
//                                     onClick={handleCancelEdit}
//                                     className="text-gray-600 hover:text-gray-800 p-1 rounded hover:bg-gray-100 transition-colors"
//                                     title="Cancel"
//                                     disabled={isSyncing}
//                                   >
//                                     <X className="w-4 h-4" />
//                                   </button>
//                                 </div>
//                               </td>
//                             </>
//                           ) : (
//                             // View Mode
//                             <>
//                               <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
//                                 {record.styleNumber}
//                               </td>
//                               <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
//                                 <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
//                                   {record.size}
//                                 </span>
//                               </td>
//                               <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
//                                 {record.channel}
//                               </td>
//                               <td className="px-6 py-4 whitespace-nowrap">
//                                 <div className="flex gap-2">
//                                   <button
//                                     onClick={() => handleEdit(record)}
//                                     className="text-blue-600 hover:text-blue-800 p-1 rounded hover:bg-blue-50 transition-colors"
//                                     title="Edit"
//                                     disabled={isSyncing}
//                                   >
//                                     <Pencil className="w-4 h-4" />
//                                   </button>
//                                   <button
//                                     onClick={() => handleDelete(record.id)}
//                                     className="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 transition-colors"
//                                     title="Delete"
//                                     disabled={isSyncing}
//                                   >
//                                     <Trash2 className="w-4 h-4" />
//                                   </button>
//                                 </div>
//                               </td>
//                             </>
//                           )}
//                         </tr>
//                       ))
//                     ) : (
//                       <tr>
//                         <td colSpan="5" className="px-6 py-12 text-center text-gray-500">
//                           <div className="flex flex-col items-center gap-2">
//                             <p className="text-lg">No records found</p>
//                             <p className="text-sm">Add your first cutting record using the form</p>
//                           </div>
//                         </td>
//                       </tr>
//                     )}
//                   </tbody>
//                 </table>
//               </div>
//             </div>
//           </div>
//         </div>
//       </div>

//       {/* Add custom CSS for animations */}
//       <style>{`
//         @keyframes slideDown {
//           from {
//             opacity: 0;
//             transform: translateY(-10px);
//           }
//           to {
//             opacity: 1;
//             transform: translateY(0);
//           }
//         }

//         @keyframes shimmer {
//           0% {
//             transform: translateX(-100%);
//           }
//           100% {
//             transform: translateX(100%);
//           }
//         }

//         .animate-slideDown {
//           animation: slideDown 0.3s ease-out;
//         }

//         .animate-shimmer {
//           animation: shimmer 2s infinite;
//         }
//       `}</style>
//     </div>
//   );
// };

// export default EmergencyCuttingList;

import React, { useEffect, useState } from 'react';
import { Pencil, Trash2, Plus, X, Save, Download, RefreshCw } from 'lucide-react';
import { fetchstyleDetailsFromGoogleSheet } from '../services/googleSheet.service';
import axios from 'axios';

const EmergencyCuttingList = () => {
  const [loading, setLoading] = useState(false);
  const [selectedChannel, setChannel] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [savedStyles, setSavedStyles] = useState([]);
  const [styleNumber, setStyleNumber] = useState('');
  const [quantity, setQuantity] = useState(1); // New state for quantity
  const [editingId, setEditingId] = useState(null);
  const [googleSheetDetails, setGoogleSheetDetails] = useState([]);
  const [editFormData, setEditFormData] = useState({
    styleNumber: '',
    size: '',
    channel: '',
    quantity: 1,
  });

  // Progress bar states
  const [syncProgress, setSyncProgress] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState('');

  const fetchGoogleSheetRecords = async () => {
    setLoading(true);
    try {
      const data = await fetchstyleDetailsFromGoogleSheet();
      setGoogleSheetDetails(data);
    } catch (error) {
      console.error('Failed to fetch googlesheet data error :: ', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchLocalStorageStyles = () => {
    const data = JSON.parse(localStorage.getItem('quick_cutting')) || [];
    // Sort by timestamp (newest first) if timestamps exist, otherwise reverse array
    const sortedData = Array.isArray(data)
      ? data.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      : [];
    setSavedStyles(sortedData);
  };

  useEffect(() => {
    fetchLocalStorageStyles();
    fetchGoogleSheetRecords();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!styleNumber || !selectedSize || !selectedChannel) {
      alert('Please fill all fields');
      return;
    }

    if (quantity < 1) {
      alert('Quantity must be at least 1');
      return;
    }

    const existingData = JSON.parse(localStorage.getItem('quick_cutting')) || [];

    // Create multiple records based on quantity
    const newRecords = [];
    const currentTimestamp = Date.now();

    for (let i = 0; i < quantity; i++) {
      newRecords.push({
        id: currentTimestamp + i, // Unique ID for each record
        styleNumber: Number(styleNumber),
        size: selectedSize,
        channel: selectedChannel,
        timestamp: currentTimestamp + i, // Slightly different timestamp for sorting
        quantity: 1, // Each individual record represents 1 piece
      });
    }

    const updatedData = [...newRecords, ...existingData];
    localStorage.setItem('quick_cutting', JSON.stringify(updatedData));

    // Reset form
    setStyleNumber('');
    setSelectedSize('');
    setChannel('');
    setQuantity(1);

    fetchLocalStorageStyles();
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this record?')) {
      const existingData = JSON.parse(localStorage.getItem('quick_cutting')) || [];
      const updatedData = existingData.filter((record) => record.id !== id);
      localStorage.setItem('quick_cutting', JSON.stringify(updatedData));
      fetchLocalStorageStyles();

      if (editingId === id) {
        setEditingId(null);
        setEditFormData({ styleNumber: '', size: '', channel: '', quantity: 1 });
      }
    }
  };

  const handleEdit = (record) => {
    setEditingId(record.id);
    setEditFormData({
      styleNumber: record.styleNumber,
      size: record.size,
      channel: record.channel,
      quantity: 1, // For editing, we'll treat it as updating one record
    });
  };

  const handleUpdate = (id) => {
    if (!editFormData.styleNumber || !editFormData.size || !editFormData.channel) {
      alert('Please fill all fields');
      return;
    }

    const existingData = JSON.parse(localStorage.getItem('quick_cutting')) || [];
    const updatedData = existingData.map((record) =>
      record.id === id
        ? {
            ...record,
            styleNumber: Number(editFormData.styleNumber),
            size: editFormData.size,
            channel: editFormData.channel,
            timestamp: Date.now(), // Update timestamp to bring it to top
            quantity: 1,
          }
        : record
    );

    // Sort again to bring updated record to top
    const sortedData = updatedData.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    localStorage.setItem('quick_cutting', JSON.stringify(sortedData));
    setEditingId(null);
    setEditFormData({ styleNumber: '', size: '', channel: '', quantity: 1 });
    fetchLocalStorageStyles();
  };

  // Bulk delete for same style
  const handleBulkDelete = (styleNumber, size, channel) => {
    if (window.confirm(`Delete all records for Style ${styleNumber} (${size} - ${channel})?`)) {
      const existingData = JSON.parse(localStorage.getItem('quick_cutting')) || [];
      const updatedData = existingData.filter(
        (record) =>
          !(
            record.styleNumber === styleNumber &&
            record.size === size &&
            record.channel === channel
          )
      );
      localStorage.setItem('quick_cutting', JSON.stringify(updatedData));
      fetchLocalStorageStyles();
    }
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditFormData({ styleNumber: '', size: '', channel: '', quantity: 1 });
  };

  const matchedData = (styleNumber) => {
    const data = googleSheetDetails.find((rec) => rec.style_number === Number(styleNumber));
    return data;
  };

  // Group records for display
  const getGroupedRecords = () => {
    const grouped = {};
    savedStyles.forEach((record) => {
      const key = `${record.styleNumber}_${record.size}_${record.channel}`;
      if (!grouped[key]) {
        grouped[key] = {
          ...record,
          count: 1,
          ids: [record.id],
        };
      } else {
        grouped[key].count++;
        grouped[key].ids.push(record.id);
      }
    });
    return Object.values(grouped);
  };

  // sync records to nocodb with progress
  const syncOrdersToFastApi = async () => {
    if (!savedStyles.length) {
      alert('No orders found to sync');
      return;
    }

    setIsSyncing(true);
    setSyncProgress(0);
    setSyncStatus('Preparing orders for sync...');

    try {
      // Step 1: Prepare payload (20%)
      setSyncProgress(20);
      setSyncStatus('Processing order data...');

      const payload = savedStyles.map((order) => ({
        channel: order.channel || '',
        style_number: Number(order.styleNumber),
        size: order.size || '',
        color: matchedData(order.styleNumber)?.color || 'Other',
        status: '',
        found_in_inventory: false,
      }));

      // Step 2: Sending to API (40%)
      setSyncProgress(40);
      setSyncStatus('Sending data to server...');

      const apiUrl = 'https://fastapi.qurvii.com/sync-orders';
      const response = await axios.post(apiUrl, payload, {
        headers: { 'Content-Type': 'application/json' },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setSyncProgress(40 + percentCompleted * 0.2);
        },
      });

      // Step 3: Processing response (60%)
      setSyncProgress(60);
      setSyncStatus('Processing server response...');

      const result = response?.data?.all_orders || [];

      // Step 4: Generating CSV (80%)
      setSyncProgress(80);
      setSyncStatus('Generating QR code sheet...');

      console.log('response', result);

      // Step 5: Complete (100%)
      setSyncProgress(100);
      setSyncStatus('Sync completed successfully!');

      setTimeout(() => {
        setIsSyncing(false);
        setSyncProgress(0);
        setSyncStatus('');
      }, 2000);

      return result;
    } catch (err) {
      console.log('Failed to sync orders', err);
      setSyncStatus('Sync failed! Please try again.');
      setSyncProgress(0);

      setTimeout(() => {
        setIsSyncing(false);
        setSyncStatus('');
      }, 2000);

      alert('Failed to sync orders. Please try again.');
    }
  };

  const downloadQRCodeSheet = async () => {
    const data = await syncOrdersToFastApi();

    if (!data || data.length === 0) {
      return;
    }

    setIsSyncing(true);
    setSyncStatus('Downloading CSV file...');
    setSyncProgress(90);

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
    ];

    const csvRows = [headers.join(',')];

    data.forEach((order) => {
      const row = [
        `"${order.channel || 'NA'}"`,
        `"${order.style_number || ''}"`,
        `"${order.size || ''}"`,
        `"${matchedData(order.style_number)?.color || 'Other'}"`,
        `(${order.style_number?.toString()?.startsWith('24') ? 'Qurvii Desi' : 'Qurvii'})`,
        `"${order.created_at || new Date().toLocaleString()}"`,
        `"${matchedData(order.style_number)?.pattern_number || 'NA'}"`,
        `"${matchedData(order.style_number)?.style_type || 'NA'}"`,
        `"${matchedData(order.style_number)?.style_name || 'Qurvii Products'}"`,
        `""`,
        `"${matchedData(order.style_number)?.style_2 || ''}"`,
        `${matchedData(order.style_number)?.accessory1 || ''}`,
        `${matchedData(order.style_number)?.accessory2 || ''}`,
        `"${matchedData(order.style_number)?.wash_care || ''}"`,
        `"${order.order_id || ''}"`,
        `"https://quickchart.io/qr?text=${order.order_id || ''}"`,
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `QR_CODE_SHEET_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setSyncProgress(100);
    setSyncStatus('Download complete!');

    setTimeout(() => {
      setIsSyncing(false);
      setSyncProgress(0);
      setSyncStatus('');
    }, 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br mt-10 from-gray-50 to-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 animate-pulse">Loading Google Sheet data...</p>
        </div>
      </div>
    );
  }

  const groupedRecords = getGroupedRecords();

  return (
    <div className="min-h-screen bg-gradient-to-br mt-10 from-gray-50 to-gray-100 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Progress Bar Section */}
        {isSyncing && (
          <div className="mb-6 bg-white rounded-lg shadow-xs p-4 animate-slideDown">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
                <span className="text-sm font-medium text-gray-700">{syncStatus}</span>
              </div>
              <span className="text-sm font-semibold text-blue-600">{syncProgress}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
              <div
                className="bg-gradient-to-r from-blue-600 to-blue-700 h-2.5 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${syncProgress}%` }}
              >
                <div className="absolute top-0 left-0 h-full w-full bg-white opacity-30 animate-shimmer"></div>
              </div>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {syncProgress < 100
                ? 'Please wait while we process your request...'
                : 'Process completed!'}
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Side - Form */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-xl shadow-xs p-6 sticky top-8">
              <div className="flex items-center gap-2 mb-6">
                <Plus className="w-5 h-5 text-blue-600" />
                <h2 className="text-xl font-semibold text-gray-800">Add New Record</h2>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Channel *</label>
                  <select
                    value={selectedChannel}
                    onChange={(e) => setChannel(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors bg-white"
                    required
                    disabled={isSyncing}
                  >
                    <option value="">Select Channel</option>
                    {[
                      'Myntra',
                      'Nykaa',
                      'Shopify',
                      'ShoppersStop',
                      'Tatacliq',
                      'Ajio',
                      'Production',
                      'Sample',
                    ].map((channel) => (
                      <option value={channel} key={channel}>
                        {channel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Style Number *
                  </label>
                  <input
                    type="number"
                    value={styleNumber}
                    onChange={(e) => setStyleNumber(e.target.value)}
                    placeholder="Enter Style Number..."
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                    required
                    disabled={isSyncing}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Size *</label>
                  <select
                    value={selectedSize}
                    onChange={(e) => setSelectedSize(e.target.value)}
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors bg-white"
                    required
                    disabled={isSyncing}
                  >
                    <option value="">Select Size</option>
                    {['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'].map((size) => (
                      <option value={size} key={size}>
                        {size}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Quantity *</label>
                  <input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    min="1"
                    placeholder="Enter Quantity..."
                    className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                    required
                    disabled={isSyncing}
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Will create {quantity} separate record(s)
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={isSyncing}
                  className={`w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-all duration-200 transform hover:scale-[1.02] focus:ring-4 focus:ring-blue-300 ${
                    isSyncing
                      ? 'opacity-50 cursor-not-allowed hover:scale-100'
                      : 'hover:from-blue-700 hover:to-blue-800'
                  }`}
                >
                  Add {quantity > 1 ? `${quantity} Records` : 'Record'} to List
                </button>
              </form>
            </div>
          </div>

          {/* Right Side - Table */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-xl shadow-xs overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-800">Cutting List Records</h2>
                    <p className="text-sm text-gray-600 mt-1">
                      Total Pieces: {savedStyles.length} • Grouped Records: {groupedRecords.length}
                    </p>
                  </div>
                  <div className="flex gap-2 items-center">
                    <button
                      onClick={downloadQRCodeSheet}
                      disabled={isSyncing || savedStyles.length === 0}
                      className={`flex items-center gap-2 bg-gradient-to-r cursor-pointer from-green-600 to-green-700 text-white font-semibold py-2.5 px-6 rounded-lg transition-all duration-200 ${
                        isSyncing || savedStyles.length === 0
                          ? 'opacity-50 cursor-not-allowed'
                          : 'hover:from-green-700 hover:to-green-800 hover:scale-[1.02]'
                      }`}
                    >
                      {isSyncing ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          Syncing...
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          Sync & Download
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => {
                        window.location.href = 'https://sachinrawat6.github.io/QrCode/';
                      }}
                      disabled={isSyncing || savedStyles.length === 0}
                      className={`flex items-center gap-2 bg-gradient-to-r cursor-pointer from-blue-600 to-purple-700 text-white font-semibold py-2.5 px-6 rounded-lg transition-all duration-200 ${
                        isSyncing || savedStyles.length === 0
                          ? 'opacity-50 cursor-not-allowed'
                          : 'hover:from-blue-700 hover:to-blue-800 hover:scale-[1.02]'
                      }`}
                    >
                      <Download className="w-4 h-4" />
                      Generate QrCodes
                    </button>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        #
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Style Number
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Size
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Channel
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Quantity
                      </th>
                      <th className="px-6 py-4 text-left text-xs font-medium text-gray-600 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {groupedRecords.length > 0 ? (
                      groupedRecords.map((group, index) => (
                        <tr key={group.ids[0]} className="hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {index + 1}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {group.styleNumber}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-xs font-medium">
                              {group.size}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {group.channel}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
                              {group.count} pcs
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex gap-2">
                              <button
                                onClick={() =>
                                  handleBulkDelete(group.styleNumber, group.size, group.channel)
                                }
                                className="text-red-600 hover:text-red-800 p-1 rounded hover:bg-red-50 transition-colors"
                                title="Delete All"
                                disabled={isSyncing}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan="6" className="px-6 py-12 text-center text-gray-500">
                          <div className="flex flex-col items-center gap-2">
                            <p className="text-lg">No records found</p>
                            <p className="text-sm">Add your first cutting record using the form</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add custom CSS for animations */}
      <style>{`
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes shimmer {
          0% {
            transform: translateX(-100%);
          }
          100% {
            transform: translateX(100%);
          }
        }

        .animate-slideDown {
          animation: slideDown 0.3s ease-out;
        }

        .animate-shimmer {
          animation: shimmer 2s infinite;
        }
      `}</style>
    </div>
  );
};

export default EmergencyCuttingList;
