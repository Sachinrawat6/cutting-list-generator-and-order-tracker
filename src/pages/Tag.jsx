// import React, { useEffect, useRef, useState, useCallback } from 'react';
// import LogDetailsForTag from '../components/LogDetailsForTag';
// import TagInputFields from '../components/TagInputFields';
// import axios from 'axios';
// import TrackingDetails from '../components/TrackingDetails';

// const Tag = () => {
//   const [trackingId, setTrackingId] = useState('');
//   const [styleNumber, setStyleNumber] = useState('');
//   const [selectedSize, setSelectedSize] = useState('');
//   const [trackingData, setTrackingData] = useState([]);
//   const [savedStyles, setSavedStyles] = useState([]);
//   const [orders, setOrders] = useState([]);
//   const [error, setError] = useState(null);
//   const [loading, setLoading] = useState(false);
//   const trackingRef = useRef();

//   function loadDataFromLocalStorage() {
//     const saved = JSON.parse(localStorage.getItem('tags')) || [];
//     setSavedStyles(saved);
//   }

//   const fetchTrackingData = useCallback(async () => {
//     if (!trackingId.trim()) return;

//     setLoading(true);
//     setError(null);

//     try {
//       const response = await axios.get(
//         `https://inventorybackend-m1z8.onrender.com/api/v1/oms/orders/shipment_tracker/${trackingId}`
//       );

//       const data = response.data.data;
//       setTrackingData(data);
//       console.log(data);

//       if (!data || data.length === 0) {
//         throw new Error('No data found for this tracking ID');
//       }

//       // Reset input and focus
//       // setTrackingId("");
//     } catch (error) {
//       setError(error.response?.data?.message || error.message || 'Failed to fetch tracking data');
//     } finally {
//       setLoading(false);
//     }
//   }, [trackingId]);

//   useEffect(() => {
//     if (trackingId) {
//       fetchTrackingData();
//     }
//   }, [trackingId, fetchTrackingData]);

//   // add order id and tracking id mapping

//   const orderAndTrackingIdMapping = async (payload) => {
//     try {
//       console.log('received payload', payload);
//       const response = await axios.post(
//         'https://picklist-backend.onrender.com/api/v1/order_id/add',
//         { records: payload },
//         {
//           headers: {
//             'Content-Type': 'application/json',
//           },
//         }
//       );

//       console.log('Mapping added', response?.data);
//     } catch (error) {
//       console.log(`Failed to add order id and tracking id mapping error :: ${error.message}`);
//     }
//   };

//   // ********************** SAVED ORDERS TO LOCALSTORAGE **************************************
//   const saveToLocalStorage = useCallback(async (styleNumber, size, order_id, tracking_id) => {
//     let existing = JSON.parse(localStorage.getItem('tags')) || [];

//     // Check if the same order_id already exists
//     const alreadyExists = existing.some((e) =>
//       Array.isArray(e.order_id) ? e.order_id.includes(order_id[0]) : e.order_id === order_id[0]
//     );

//     if (!alreadyExists) {
//       const newEntry = {
//         styleNumber,
//         size,
//         order_id,
//         timestamp: new Date().toLocaleString(),
//         tracking_id,
//       };

//       localStorage.setItem('tag_download', false);
//       // orderAndTrackingIdMapping(payload);
//       // Add new entry at the top of the array
//       const updatedItems = [newEntry, ...existing];
//       localStorage.setItem('tags', JSON.stringify(updatedItems));

//       setSavedStyles(updatedItems);
//       window.location.reload();
//       trackingRef.current.focus();
//       console.log('Saved:', newEntry);
//     } else {
//       console.log('Order already exists, skipping:', order_id);
//     }

//     // setTrackingId("");
//     if (trackingRef.current) {
//       trackingRef.current.focus();
//     }
//   }, []);

//   // ******************************** manual entry ***********************
//   const addManual = useCallback(() => {
//     if (!styleNumber || !selectedSize) return;

//     const existingIds = savedStyles.flatMap((o) => o.order_id);
//     const matched_orders = orders.filter(
//       (o) => o.style_number === Number(styleNumber) && o.size === selectedSize
//     );

//     const nextOrder = matched_orders.find((o) => !existingIds.includes(o.order_id));
//     if (nextOrder) {
//       console.log('Matched:', styleNumber, selectedSize, nextOrder.order_id);
//       saveToLocalStorage(styleNumber, selectedSize, [nextOrder.order_id]);
//       window.location.reload();
//       trackingRef.current.focus();
//     } else {
//       console.log('All used:', styleNumber, selectedSize, 'Na');
//     }
//   }, [styleNumber, selectedSize, orders, savedStyles, saveToLocalStorage]);

//   // Load saved styles from localStorage on component mount

//   useEffect(() => {
//     loadDataFromLocalStorage();
//     trackingRef.current.focus();
//   }, []);

//   return (
//     <div className="bg-gray-50 mt-10 py-8 px-4 sm:px-6 lg:px-8">
//       <div className="container mx-auto">
//         <div className="mb-8">
//           <h2 className="text-2xl font-bold text-gray-900">Tag Generation</h2>
//         </div>

//         <div className="bg-white rounded-xl shadow-sm p-6">
//           <div className="flex flex-col lg:flex-row gap-8">
//             {/* Left Section - Log Details */}
//             <div className="lg:w-2/4">
//               <LogDetailsForTag orders={orders} setOrders={setOrders} />
//             </div>

//             {/* Middle Section - Form */}
//             <div className="lg:w-1/4">
//               <TagInputFields
//                 addManual={addManual}
//                 trackingId={trackingId}
//                 ref={trackingRef}
//                 styleNumber={styleNumber}
//                 setStyleNumber={setStyleNumber}
//                 setTrackingId={setTrackingId}
//                 selectedSize={selectedSize}
//                 setSelectedSize={setSelectedSize}
//               />
//             </div>

//             <div className="lg:w-2/4">
//               <TrackingDetails
//                 data={trackingData}
//                 orders={orders}
//                 trackingId={trackingId}
//                 saveToLocalStorage={saveToLocalStorage}
//                 savedMapping={orderAndTrackingIdMapping}
//               />
//             </div>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default Tag;
import React, { useEffect, useRef, useState, useCallback } from 'react';
import LogDetailsForTag from '../components/LogDetailsForTag';
import TagInputFields from '../components/TagInputFields';
import axios from 'axios';
import TrackingDetails from '../components/TrackingDetails';

const Tag = () => {
  const [trackingId, setTrackingId] = useState('');
  const [styleNumber, setStyleNumber] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [trackingData, setTrackingData] = useState([]);
  const [savedStyles, setSavedStyles] = useState([]);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const trackingRef = useRef();
  const abortControllerRef = useRef(null);

  function loadDataFromLocalStorage() {
    const saved = JSON.parse(localStorage.getItem('tags')) || [];
    setSavedStyles(saved);
  }

  // ****** FIX: cancel previous in-flight request if a new trackingId comes in fast (scanner) ******
  const fetchTrackingData = useCallback(async (id) => {
    if (!id || !id.trim()) return;

    // Cancel any previous pending request so scanner spam doesn't queue up slow responses
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const response = await axios.get(
        `https://inventorybackend-m1z8.onrender.com/api/v1/oms/orders/shipment_tracker/${id}`,
        { signal: controller.signal }
      );

      const data = response.data.data;
      setTrackingData(data);

      if (!data || data.length === 0) {
        throw new Error('No data found for this tracking ID');
      }
    } catch (error) {
      if (axios.isCancel(error) || error.name === 'CanceledError') return; // ignore aborted requests
      setError(error.response?.data?.message || error.message || 'Failed to fetch tracking data');
      setTrackingData([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (trackingId) {
      fetchTrackingData(trackingId);
    }
  }, [trackingId, fetchTrackingData]);

  // add order id and tracking id mapping
  const orderAndTrackingIdMapping = async (payload) => {
    try {
      const response = await axios.post(
        'https://picklist-backend.onrender.com/api/v1/order_id/add',
        { records: payload },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );
      console.log('Mapping added', response?.data);
    } catch (error) {
      console.log(`Failed to add order id and tracking id mapping error :: ${error.message}`);
    }
  };

  // ********************** SAVED ORDERS TO LOCALSTORAGE **************************************
  // FIX: no more reload. Update localStorage + state instantly, then reset for next scan.
  const saveToLocalStorage = useCallback((styleNumber, size, order_id, tracking_id) => {
    let existing = JSON.parse(localStorage.getItem('tags')) || [];

    const alreadyExists = existing.some((e) =>
      Array.isArray(e.order_id) ? e.order_id.includes(order_id[0]) : e.order_id === order_id[0]
    );

    if (!alreadyExists) {
      const newEntry = {
        styleNumber,
        size,
        order_id,
        timestamp: new Date().toLocaleString(),
        tracking_id,
      };

      localStorage.setItem('tag_download', false);

      const updatedItems = [newEntry, ...existing];
      localStorage.setItem('tags', JSON.stringify(updatedItems));

      // instant UI update, no reload needed
      setSavedStyles(updatedItems);
      console.log('Saved:', newEntry);
    } else {
      console.log('Order already exists, skipping:', order_id);
    }

    // reset scan state so scanner is ready for the next tracking id immediately
    setTrackingId('');
    setTrackingData([]);

    if (trackingRef.current) {
      trackingRef.current.focus();
    }
  }, []);

  // ******************************** manual entry ***********************
  const addManual = useCallback(() => {
    if (!styleNumber || !selectedSize) return;

    const existingIds = savedStyles.flatMap((o) => o.order_id);
    const matched_orders = orders.filter(
      (o) => o.style_number === Number(styleNumber) && o.size === selectedSize
    );

    const nextOrder = matched_orders.find((o) => !existingIds.includes(o.order_id));
    if (nextOrder) {
      saveToLocalStorage(styleNumber, selectedSize, [nextOrder.order_id]);
    } else {
      console.log('All used:', styleNumber, selectedSize, 'Na');
    }
  }, [styleNumber, selectedSize, orders, savedStyles, saveToLocalStorage]);

  // Load saved styles from localStorage on component mount
  useEffect(() => {
    loadDataFromLocalStorage();
    trackingRef.current.focus();
  }, []);

  return (
    <div className="bg-gray-50 mt-10 py-8 px-4 sm:px-6 lg:px-8">
      <div className="container mx-auto">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Tag Generation</h2>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Left Section - Log Details */}
            <div className="lg:w-2/4">
              <LogDetailsForTag orders={orders} setOrders={setOrders} />
            </div>

            {/* Middle Section - Form */}
            <div className="lg:w-1/4">
              <TagInputFields
                addManual={addManual}
                trackingId={trackingId}
                ref={trackingRef}
                styleNumber={styleNumber}
                setStyleNumber={setStyleNumber}
                setTrackingId={setTrackingId}
                selectedSize={selectedSize}
                setSelectedSize={setSelectedSize}
              />
            </div>

            <div className="lg:w-2/4">
              <TrackingDetails
                data={trackingData}
                orders={orders}
                trackingId={trackingId}
                loading={loading}
                error={error}
                savedStyles={savedStyles}
                setSavedStyles={setSavedStyles}
                saveToLocalStorage={saveToLocalStorage}
                savedMapping={orderAndTrackingIdMapping}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Tag;
