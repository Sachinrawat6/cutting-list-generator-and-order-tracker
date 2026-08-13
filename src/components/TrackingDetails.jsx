// import React, { useEffect, useState } from 'react';
// import { utils, writeFile } from 'xlsx';
// import axios from 'axios';

// const TrackingDetails = ({ data, orders, trackingId, saveToLocalStorage, savedMapping }) => {
//   const [savedStyles, setSavedStyles] = useState([]);
//   const [mrpAndTitle, setMrpAndTitle] = useState([]);
//   const [downloading, setDownloading] = useState(false);

//   useEffect(() => {
//     const saved = JSON.parse(window.localStorage.getItem('tags')) || [];
//     setSavedStyles(saved); // yahan array ke andar dubara wrap mat karo
//   }, [trackingId, saveToLocalStorage]);

//   const fetchMrpAndTitle = async () => {
//     try {
//       const response = await axios.get(`https://inventorybackend-m1z8.onrender.com/api/product`);
//       const data = response.data;
//       setMrpAndTitle(data);
//       console.log(data);
//     } catch (error) {
//       console.log('Failed to fetch color and title data', error);
//     }
//   };

//   useEffect(() => {
//     fetchMrpAndTitle();
//   }, []);

//   const processData = () => {
//     if (!Array.isArray(data) || data.length === 0) return;

//     // pehle se saved IDs nikal lo
//     const existingIds = savedStyles.flatMap((o) => o.order_id);

//     data.forEach((item) => {
//       const styleNumber = item?.product_sku_code?.split('-')[0];
//       const size = item?.product_sku_code?.split('-')[2];

//       const matched_orders = orders.filter(
//         (o) => o.style_number === Number(styleNumber) && o.size === size
//       );

//       // pehla aisa order_id jo abhi tak save nahi hua
//       const nextOrder = matched_orders.find((o) => !existingIds.includes(o.order_id));

//       if (nextOrder) {
//         console.log('Matched:', styleNumber, size, nextOrder.order_id);
//         saveToLocalStorage(styleNumber, size, [nextOrder.order_id], trackingId);

//         // us order_id ko existingIds me add karo taki agle iteration me skip ho jaye
//         existingIds.push(nextOrder.order_id);
//       } else {
//         console.log('All used:', styleNumber, size, 'Na');
//       }
//     });
//   };

//   useEffect(() => {
//     processData();
//   }, [trackingId, data]);

//   // ********************** download tag csv *****************************

//   const getMrpAndStyleName = (data) => {
//     const matchedProduct = mrpAndTitle.find((p) => p.style_code === Number(data));
//     return {
//       mrp: matchedProduct?.mrp,
//       title: matchedProduct?.style_name,
//       color: matchedProduct?.color,
//     };
//   };

//   const exportToCSV = async () => {
//     if (savedStyles.length === 0) {
//       alert('No data to export');
//       return;
//     }

//     const isTagDownloaded = localStorage.getItem('tag_download');
//     console.log('tag_download:', isTagDownloaded);

//     try {
//       setDownloading(true);

//       if (isTagDownloaded !== 'true') {
//         const payload = savedStyles
//           .map((r) => ({
//             tracking_id: r.tracking_id,
//             order_id: Number(r.order_id?.[0]),
//           }))
//           .filter((item) => item.tracking_id && item.order_id && !isNaN(item.order_id)); // <-- skip invalid rows

//         if (payload.length > 0) {
//           console.log('payload for mapping:', payload);
//           await savedMapping(payload);
//           alert('Mapping added');
//         } else {
//           console.log('No valid records for mapping, skipping API call.');
//         }

//         localStorage.setItem('tag_download', 'true');
//       }
//     } catch (error) {
//       console.log('failed to map order and tracking ids error :: ', error);
//     } finally {
//       setDownloading(false);
//     }

//     // ---------------------------------------
//     // 👉 CSV SHOULD DOWNLOAD EVERY SINGLE TIME
//     // ---------------------------------------
//     const csvData = savedStyles.map((item) => ({
//       'Style Number': item.styleNumber,
//       Size: item.size,
//       Color: getMrpAndStyleName(item.styleNumber).color,
//       Brand: 'Qurvii',
//       '(Do not touch) Order Id': item.order_id[0],
//       'image 100x100 qr image': `https://quickchart.io/qr?text=${item.order_id[0] || ''}`,
//       'Product Name': getMrpAndStyleName(item.styleNumber).title || 'Qurvii Product',
//     }));

//     const ws = utils.json_to_sheet(csvData);
//     const wb = utils.book_new();
//     utils.book_append_sheet(wb, ws, 'Labels');

//     writeFile(wb, `Qurvii_Labels_${new Date().toISOString().split('T')[0]}.csv`);
//   };

//   const deleteTag = () => {
//     const confirm = window.confirm('Are you sure want to delete all added tag details.');
//     if (!confirm) return;
//     localStorage.removeItem('tags');
//     window.location.reload();
//   };

//   if (downloading) {
//     return <p className="text-center mt-4 animate-pulse text-xl ">downloading...</p>;
//   }

//   return (
//     <div className="bg-white rounded-lg shadow-xs p-6">
//       <div className="flex justify-between items-center">
//         <h1 className="text-2xl font-bold text-gray-800 mb-6 pb-2 border-b border-gray-200">
//           Added Styles : <span className="text-blue-500 font-bold"> {savedStyles.length} </span>
//         </h1>
//         <div className="flex gap-4">
//           <button
//             onClick={exportToCSV}
//             className="bg-blue-400 text-white py-2 px-4 rounded-md cursor-pointer hover:bg-blue-200  ease-in duration-75"
//           >
//             Download Tag
//           </button>
//           <button
//             onClick={deleteTag}
//             className="bg-red-400 text-white py-2 px-4 rounded-md cursor-pointer hover:bg-red-200  ease-in duration-75"
//           >
//             Delete All
//           </button>
//         </div>
//       </div>

//       <div className="overflow-x-auto">
//         <table className="min-w-full divide-y divide-gray-200">
//           <thead className="bg-gray-50">
//             <tr>
//               <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                 #No.
//               </th>
//               <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                 Style Number
//               </th>
//               <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                 Size
//               </th>
//               <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                 Order ID
//               </th>
//             </tr>
//           </thead>
//           <tbody className="bg-white divide-y divide-gray-200">
//             {savedStyles.length > 0 &&
//               savedStyles.map((item, index) => (
//                 <tr key={index} className="hover:bg-gray-50 transition-colors">
//                   <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
//                     {index + 1}
//                   </td>
//                   <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
//                     {item.styleNumber}
//                   </td>
//                   <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{item.size}</td>
//                   <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
//                     {item.order_id}
//                   </td>
//                 </tr>
//               ))}
//           </tbody>
//         </table>
//       </div>

//       {data.length === 0 && (
//         <div className="text-center py-8 text-gray-500">No style data available</div>
//       )}
//     </div>
//   );
// };

// export default TrackingDetails;
import React, { useEffect, useState, useRef } from 'react';
import { utils, writeFile } from 'xlsx';
import axios from 'axios';

const TrackingDetails = ({
  data,
  orders,
  trackingId,
  loading,
  error,
  savedStyles,
  setSavedStyles,
  saveToLocalStorage,
  savedMapping,
}) => {
  const [mrpAndTitle, setMrpAndTitle] = useState([]);
  const [downloading, setDownloading] = useState(false);
  // FIX: track which trackingId's data we've already processed so we don't re-save on re-renders
  const processedTrackingIdRef = useRef(null);

  // FIX: mrp/title list only needs to be fetched once, no longer refetched on every reload
  useEffect(() => {
    const fetchMrpAndTitle = async () => {
      try {
        const response = await axios.get(`https://inventorybackend-m1z8.onrender.com/api/product`);
        setMrpAndTitle(response.data);
      } catch (error) {
        console.log('Failed to fetch color and title data', error);
      }
    };
    fetchMrpAndTitle();
  }, []);

  // FIX: as soon as tracking data arrives, match + save to localStorage immediately (no reload wait)
  useEffect(() => {
    if (!Array.isArray(data) || data.length === 0) return;
    if (!trackingId) return;
    if (processedTrackingIdRef.current === trackingId) return; // avoid double-processing same scan

    const existingIds = savedStyles.flatMap((o) => o.order_id);

    data.forEach((item) => {
      const styleNumber = item?.product_sku_code?.split('-')[0];
      const size = item?.product_sku_code?.split('-')[2];

      const matched_orders = orders.filter(
        (o) => o.style_number === Number(styleNumber) && o.size === size
      );

      const nextOrder = matched_orders.find((o) => !existingIds.includes(o.order_id));

      if (nextOrder) {
        saveToLocalStorage(styleNumber, size, [nextOrder.order_id], trackingId);
        existingIds.push(nextOrder.order_id);
      } else {
        console.log('All used:', styleNumber, size, 'Na');
      }
    });

    processedTrackingIdRef.current = trackingId;
  }, [trackingId, data, orders, savedStyles, saveToLocalStorage]);

  // ********************** download tag csv *****************************

  const getMrpAndStyleName = (data) => {
    const matchedProduct = mrpAndTitle.find((p) => p.style_code === Number(data));
    return {
      mrp: matchedProduct?.mrp,
      title: matchedProduct?.style_name,
      color: matchedProduct?.color,
    };
  };

  const exportToCSV = async () => {
    if (savedStyles.length === 0) {
      alert('No data to export');
      return;
    }

    const isTagDownloaded = localStorage.getItem('tag_download');

    try {
      setDownloading(true);

      if (isTagDownloaded !== 'true') {
        const payload = savedStyles
          .map((r) => ({
            tracking_id: r.tracking_id,
            order_id: Number(r.order_id?.[0]),
          }))
          .filter((item) => item.tracking_id && item.order_id && !isNaN(item.order_id));

        if (payload.length > 0) {
          await savedMapping(payload);
          alert('Mapping added');
        } else {
          console.log('No valid records for mapping, skipping API call.');
        }

        localStorage.setItem('tag_download', 'true');
      }
    } catch (error) {
      console.log('failed to map order and tracking ids error :: ', error);
    } finally {
      setDownloading(false);
    }

    const csvData = savedStyles.map((item) => ({
      'Style Number': item.styleNumber,
      Size: item.size,
      Color: getMrpAndStyleName(item.styleNumber).color,
      Brand: 'Qurvii',
      '(Do not touch) Order Id': item.order_id[0],
      'image 100x100 qr image': `https://quickchart.io/qr?text=${item.order_id[0] || ''}`,
      'Product Name': getMrpAndStyleName(item.styleNumber).title || 'Qurvii Product',
    }));

    const ws = utils.json_to_sheet(csvData);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, 'Labels');

    writeFile(wb, `Qurvii_Labels_${new Date().toISOString().split('T')[0]}.csv`);
  };

  // FIX: no reload, just clear state directly
  const deleteTag = () => {
    const confirm = window.confirm('Are you sure want to delete all added tag details.');
    if (!confirm) return;
    localStorage.removeItem('tags');
    localStorage.removeItem('tag_download');
    setSavedStyles([]);
    processedTrackingIdRef.current = null;
  };

  if (downloading) {
    return <p className="text-center mt-4 animate-pulse text-xl ">downloading...</p>;
  }

  return (
    <div className="bg-white rounded-lg shadow-xs p-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-800 mb-6 pb-2 border-b border-gray-200">
          Added Styles : <span className="text-blue-500 font-bold"> {savedStyles.length} </span>
        </h1>
        <div className="flex gap-4">
          <button
            onClick={exportToCSV}
            className="bg-blue-400 text-white py-2 px-4 rounded-md cursor-pointer hover:bg-blue-200  ease-in duration-75"
          >
            Download Tag
          </button>
          <button
            onClick={deleteTag}
            className="bg-red-400 text-white py-2 px-4 rounded-md cursor-pointer hover:bg-red-200  ease-in duration-75"
          >
            Delete All
          </button>
        </div>
      </div>

      {/* FIX: show loading/error state for the currently in-flight tracking id fetch */}
      {loading && <p className="text-sm text-gray-500 mb-2">Fetching tracking data...</p>}
      {error && <p className="text-sm text-red-500 mb-2">{error}</p>}

      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                #No.
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Style Number
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Size
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Order ID
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {savedStyles.length > 0 &&
              savedStyles.map((item, index) => (
                <tr key={index} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {index + 1}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {item.styleNumber}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{item.size}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {item.order_id}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {(!data || data.length === 0) && (
        <div className="text-center py-8 text-gray-500">No style data available</div>
      )}
    </div>
  );
};

export default TrackingDetails;
