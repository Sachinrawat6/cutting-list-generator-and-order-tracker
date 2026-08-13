import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useGlobalContext } from '../context/PicklistRecordContext';
import AlterInput from '../components/AlterInput';
import patternData from '../csvjson.json';

const SkuScanner = () => {
  const [skuInput, setSkuInput] = useState('');
  const [manualStyle, setManualStyle] = useState('');
  const [alterManualStyle, setAlterManualStyle] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [alterSelectedSize, setAlterSelectedSize] = useState('');
  const [scannedData, setScannedData] = useState([]);
  const [alterScannedData, setAlterScannedData] = useState([]);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(false);
  const barcodeInputRef = useRef(null);
  const alterInputRef = useRef();
  const [picklistId, setPicklistId] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [picklistRecords, setPicklistRecords] = useState([]);
  const [syncProgress, setSyncProgress] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [searchStyle, setSearchStyle] = useState('');
  const { syncLogData } = useGlobalContext();
  const [searchTerm, setSearchTerm] = useState('');
  const [showAlterSize, setShowAlterSize] = useState(false);
  const [PICKLIST_RESPONSE, setPICKLIST_RESPONSE] = useState();
  const [reportGenerating, setReportGenerating] = useState(false);
  const [order_id, setOrderId] = useState('');
  // Add new state for row-specific order IDs
  const [rowOrderIds, setRowOrderIds] = useState({});
  const [rackSpaceData, setRackSpaceData] = useState([]);
  // Size options
  const sizes = ['select size', 'XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];

  const ORDER_ID_MAPPING_URL =
    'https://raw-material-backend.onrender.com/api/v1/order-id-mapping/get-rackspace';
  // *********************** FETCH RACK SPACE DATA *******************************
  const fetchOrderIdMapping = async (orderId) => {
    try {
      const response = await axios.get(`${ORDER_ID_MAPPING_URL}?order_id=${orderId}`);
      console.log('Full API Response:', response.data);

      // Check the actual response structure
      const data = response.data?.message;

      if (!data) {
        console.log("No 'message' field in response");
        return [];
      }

      console.log('Data received (type):', typeof data);
      console.log('Is array?', Array.isArray(data));

      // Handle both cases: object or array
      if (Array.isArray(data)) {
        return data;
      } else if (data && typeof data === 'object') {
        // Convert single object to array
        return [data];
      } else {
        console.log('Unexpected data format:', data);
        return [];
      }
    } catch (error) {
      console.error('Failed to fetch order id mapping data', error);
      return [];
    }
  };

  // *********************** FETCH PICKLIST RESPONSE DATA *******************************
  const fetchPicklistResponse = async (picklist_id) => {
    try {
      const response = await axios.get(
        `https://picklist-backend.onrender.com/api/v1/picklist-responses/picklist-id?picklist_id=${picklist_id}`
      );
      setPICKLIST_RESPONSE(response.data.data[0]);
      console.log(response.data.data);
    } catch (error) {
      console.log('Failed to fetch picklist response');
    }
  };

  useEffect(() => {
    if (picklistId > 4) {
      fetchPicklistResponse(picklistId);
    }
  }, [picklistId]);

  // Load saved data from localStorage
  useEffect(() => {
    const savedData = localStorage.getItem('scannedSkuData');
    if (savedData) {
      setScannedData(JSON.parse(savedData));
    }
  }, []);

  // load alter saved data from localStorage

  useEffect(() => {
    const savedData = localStorage.getItem('alterScannedData');
    if (savedData) {
      setAlterScannedData(JSON.parse(savedData));
    }
  }, []);

  // Auto-fetch product when manualStyle changes to 5 digits
  useEffect(() => {
    if (manualStyle.length === 5) {
      handleFetchProduct(manualStyle);
    } else {
      setProduct(null);
    }
  }, [manualStyle]);

  // Fetch picklist records when picklistId changes and is valid
  useEffect(() => {
    if (picklistId && picklistId.length >= 5 && employeeId.length > 0) {
      fetchPicklistRecords(picklistId);
    }
  }, [picklistId, employeeId]);

  const extractSkuData = (sku) => {
    const parts = sku.split('-');
    let styleNumber = '';
    let size = '';
    styleNumber = parts[0];
    size = parts.length === 2 ? parts[1]?.toUpperCase() : parts[2]?.toUpperCase();

    return { styleNumber, size };
  };

  const handleSkuInput = (e) => {
    const value = e.target.value;
    setSkuInput(value);

    if (value.includes('\n') || value.includes('\t')) {
      const cleanValue = value.replace(/[\n\t]/g, '').trim();
      processScannedSku(cleanValue);
    }
  };

  const processScannedSku = (sku) => {
    const { styleNumber, size } = extractSkuData(sku);

    if (styleNumber) {
      const newEntry = {
        sku,
        styleNumber,
        size: size || selectedSize,
        timestamp: new Date().toISOString(),
      };

      const updatedData = [...scannedData, newEntry];
      setScannedData(updatedData);
      localStorage.setItem('scannedSkuData', JSON.stringify(updatedData));

      if (size) setSelectedSize(size);

      if (styleNumber.length === 5) {
        handleFetchProduct(styleNumber);
      }

      setSkuInput('');
      if (barcodeInputRef.current) {
        barcodeInputRef.current.focus();
        setSelectedSize('');
      }
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualStyle || manualStyle.length !== 5) {
      alert('Please enter a valid 5-digit style number');
      return;
    }

    const newEntry = {
      sku: `${manualStyle}-${selectedSize}`,
      styleNumber: manualStyle,
      size: selectedSize,
      timestamp: new Date().toISOString(),
    };

    const updatedData = [...scannedData, newEntry];
    setScannedData(updatedData);
    localStorage.setItem('scannedSkuData', JSON.stringify(updatedData));

    setManualStyle('');
    setSelectedSize('');

    if (barcodeInputRef.current) {
      barcodeInputRef.current.focus();
    }
  };

  // ******************** save alter data to mongodb *********************
  const saveToMongoDB = async () => {
    if (alterScannedData.length === 0) return;
    const log = Date.now();
    try {
      const payload = alterScannedData.map((record) => ({
        style_number: record.styleNumber,
        actual_size: record.size,
        alter_size: record.sku?.split('-')[1],
        employee_id: employeeId,
        pick_list_id: picklistId,
        status: 'Pending',
        alterId: log,
        rack_space: record.rack_space,
        channel: 'Test',
      }));
      const response = await axios.post(
        'https://stylewise-backend-uqx8.onrender.com/api/v1/alter-style/add-alter-style',
        {
          payload,
          picklist_id: picklistId,
        }
      );
      console.log(response);
    } catch (error) {
      console.error('Failed to save data on mongodb error :: ', error);
    }
  };

  //  **************** alter manual submition *************

  const handleAlterManualSubmit = (e) => {
    e.preventDefault();
    if (!alterManualStyle || alterManualStyle?.toString().length !== 5) {
      alert('Please enter a valid 5-digit style number');
      return;
    }

    const newEntry = {
      sku: `${alterManualStyle}-${alterSelectedSize}`,
      styleNumber: alterManualStyle,
      size: alterSelectedSize,
      timestamp: new Date().toISOString(),
    };

    const updatedData = [newEntry, ...scannedData];
    setScannedData(updatedData);
    localStorage.setItem('scannedSkuData', JSON.stringify(updatedData));

    // ************ set alter scanned data *************************
    const alterNewEntry = {
      sku: `${alterManualStyle}-${alterSelectedSize}`,
      styleNumber: alterManualStyle,
      size: selectedSize,
      timestamp: new Date().toISOString(),
    };

    const alteredData = [alterNewEntry, ...alterScannedData];
    setAlterScannedData(alteredData);
    localStorage.setItem('alterScannedData', JSON.stringify(alteredData));

    if (alterInputRef.current) {
      alterInputRef.current.focus();
      setAlterManualStyle('');
      setAlterSelectedSize('');
      setSelectedSize('');
    }
  };

  const handleFetchProduct = async (styleNumber) => {
    setLoading(true);
    try {
      const response = await fetch(
        `https://inventorybackend-m1z8.onrender.com/api/product?style_code=${styleNumber}`
      );
      const data = await response.json();
      if (data[0]) {
        setProduct(data[0]);
      } else {
        setProduct({
          style_id: styleNumber,
          brand: 'Not Found',
          imageUrl: '',
        });
      }
    } catch (error) {
      console.error('Failed to fetch product details:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPicklistRecords = async (id) => {
    setLoading(true);
    let allRecords = [];
    try {
      const response = await axios.get(
        `https://picklist-backend.onrender.com/api/v1/picklist/picklist-by-id?picklist_id=${id}`
      );
      allRecords = response.data.data || [];

      // Initialize status if not set
      const recordsWithStatus = allRecords.map((record) => ({
        ...record,
        status: record.status || 'Cutting',
      }));

      setPicklistRecords(recordsWithStatus);
    } catch (err) {
      console.error('Error fetching picklist records:', err);
    } finally {
      setLoading(false);
    }
  };

  const clearData = () => {
    localStorage.removeItem('scannedSkuData');
    setScannedData([]);
  };

  const clearAlterData = () => {
    localStorage.removeItem('alterScannedData');
    setAlterScannedData([]);
  };

  // const scanComplete = async () => {
  //   if (!picklistId || !employeeId || scannedData.length === 0) {
  //     alert('Please enter picklist ID, employee ID and scan at least one item');
  //     return;
  //   }
  //   const confirmScan = window.confirm('Are you sure you want to confirm the scan is done?');
  //   if (!confirmScan) {
  //     return;
  //   }

  //   const picklist_id_exists = PICKLIST_RESPONSE?.picklist_id === Number(picklistId);

  //   if (picklist_id_exists) {
  //     alert('Picklist orders already scanned.');
  //     setPicklistId('');
  //     setEmployeeId('');
  //     setPicklistRecords([]);
  //     setScannedData([]);
  //     setAlterScannedData([]);
  //     clearAlterData();
  //     localStorage.removeItem('scannedSkuData');
  //     localStorage.removeItem('alterScannedData');
  //     return;
  //   }
  //   setSyncing(true);
  //   setSyncProgress(0);

  //   try {
  //     const payload = picklistRecords.map((record) => ({
  //       picklist_id: record.picklist_id,
  //       style_number: record.style_number,
  //       size: record.size,
  //       brand: record.brand,
  //       channel: record.channel,
  //       employee_id: employeeId,
  //       status: record.status,
  //       color:
  //         patternData.find((o) => Number(o.style_number) === Number(record.style_number))?.color ||
  //         'Other',
  //       scanned_at: new Date().toISOString(),
  //       isSplit: record.isSplit,
  //       parentStyle: record.parentStyle,
  //       rackSpace: record?.rackSpace || '',
  //       realated_stock: record?.realated_stock || {},

  //       // testing
  //       // rackSpace: "test",
  //       // realated_stock: { "xxs": { stock: 1 } }
  //     }));

  //     // const response = await axios.post(
  //     //   `https://picklist-backend.onrender.com/api/v1/picklist-responses/create-response`,
  //     //   { responses: payload }
  //     // );

  //     const response = await axios.post(
  //       'http://localhost:5000/api/v1/picklist-responses/create-response',
  //       { responses: payload },
  //       {
  //         headers: {
  //           'Content-Type': 'application/json',
  //         },
  //       }
  //     );
  //     console.log(response);
  //     if (alterScannedData.length > 0) {
  //       await saveToMongoDB();
  //     }

  //     console.log('Payload data', payload);
  //     localStorage.setItem('picklist_id', picklistId);
  //     localStorage.setItem('mail_sent', false);

  //     clearData();
  //     clearAlterData();
  //     setShowSuccess(true);
  //     setTimeout(() => {
  //       setShowSuccess(false);
  //       // Clear the scanned data after successful sync
  //       setScannedData([]);
  //       setAlterScannedData([]);
  //     }, 500);
  //     // window.location.reload();
  //   } catch (error) {
  //     console.error('❌ Failed to create records in MongoDB', error);
  //     alert('Error creating records in MONGODB');
  //   } finally {
  //     setSyncing(false);
  //     setSyncProgress(100);
  //   }
  // };

  const scanComplete = async () => {
    if (!picklistId || !employeeId || scannedData.length === 0) {
      alert('Please enter picklist ID, employee ID and scan at least one item');
      return;
    }

    const confirmScan = window.confirm('Are you sure you want to confirm the scan is done?');
    if (!confirmScan) {
      return;
    }

    const picklist_id_exists = PICKLIST_RESPONSE?.picklist_id === Number(picklistId);

    if (picklist_id_exists) {
      alert('Picklist orders already scanned.');
      setPicklistId('');
      setEmployeeId('');
      setPicklistRecords([]);
      setScannedData([]);
      setAlterScannedData([]);
      clearAlterData();
      localStorage.removeItem('scannedSkuData');
      localStorage.removeItem('alterScannedData');
      return;
    }

    setSyncing(true);
    setSyncProgress(0);

    try {
      // Prepare payload
      const basePayload = picklistRecords.map((record) => ({
        picklist_id: record.picklist_id,
        style_number: record.style_number,
        size: record.size,
        brand: record.brand,
        channel: record.channel,
        employee_id: employeeId,
        status: record.status,
        color:
          patternData.find((o) => Number(o.style_number) === Number(record.style_number))?.color ||
          'Other',
        scanned_at: new Date().toISOString(),
        isSplit: record.isSplit,
        parentStyle: record.parentStyle,
        rackSpace: record?.rackSpace || '',
        realated_stock: record?.realated_stock || {},
      }));

      // Combine with alterScannedData if exists
      let allRecords = [...basePayload];
      if (alterScannedData.length > 0) {
        // Assuming alterScannedData has similar structure
        const alterPayload = alterScannedData.map((record) => ({
          ...record,
          employee_id: employeeId,
          scanned_at: new Date().toISOString(),
        }));
        allRecords = [...allRecords, ...alterPayload];
      }

      // Split records into chunks of 50
      const chunkSize = 50;
      const chunks = [];
      for (let i = 0; i < allRecords.length; i += chunkSize) {
        chunks.push(allRecords.slice(i, i + chunkSize));
      }

      console.log(`Total records: ${allRecords.length}, Chunks: ${chunks.length}`);

      // Send chunks sequentially
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];

        // Update progress
        const progress = Math.round(((i + 1) / chunks.length) * 100);
        setSyncProgress(progress);

        try {
          const response = await axios.post(
            'https://picklist-backend.onrender.com/api/v1/picklist-responses/create-response',
            { responses: chunk },
            {
              headers: {
                'Content-Type': 'application/json',
              },
            }
          );

          console.log(`Chunk ${i + 1}/${chunks.length} sent successfully`, response.data);
        } catch (chunkError) {
          console.error(`❌ Failed to send chunk ${i + 1}/${chunks.length}`, chunkError);
          alert(`Error sending batch ${i + 1}/${chunks.length}. Please try again.`);
          throw chunkError; // Stop execution if any chunk fails
        }
      }

      // If alterScannedData needs separate saving, handle it here
      if (alterScannedData.length > 0 && allRecords.length > basePayload.length) {
        console.log('Alter data already included in chunks');
        // await saveToMongoDB(); // Remove this if alter data is already included above
      }

      console.log('All records sent successfully');
      localStorage.setItem('picklist_id', picklistId);
      localStorage.setItem('mail_sent', false);

      clearData();
      clearAlterData();
      setShowSuccess(true);
      setTimeout(() => {
        setShowSuccess(false);
        setScannedData([]);
        setAlterScannedData([]);
      }, 500);
    } catch (error) {
      console.error('❌ Failed to create records in MongoDB', error);
      alert('Error creating records in MONGODB');
    } finally {
      setSyncing(false);
      setSyncProgress(100);
    }
  };
  const updateStatus = async (id, status) => {
    try {
      // Update local state first for immediate UI feedback
      setPicklistRecords((prevRecords) =>
        prevRecords.map((record) => (record._id === id ? { ...record, status } : record))
      );
    } catch (error) {
      console.error('Failed to update status:', error);
    }
  };

  const deleteEntry = (index) => {
    const newData = [...scannedData];
    newData.splice(index, 1);
    setScannedData(newData);
    localStorage.setItem('scannedSkuData', JSON.stringify(newData));
  };

  const deleteAlterEntry = (index) => {
    const newData = [...alterScannedData];
    newData.splice(index, 1);
    setAlterScannedData(newData);
    localStorage.setItem('alterScannedData', JSON.stringify(newData));
  };

  useEffect(() => {
    if (searchStyle.length === 5) {
      handleFetchProduct(searchStyle);
    }
  }, [searchTerm]);

  useEffect(() => {
    if (picklistRecords.length > 0 && scannedData.length > 0) {
      setPicklistRecords((prevRecords) => {
        // Create a map to track how many times each style+size is scanned
        const scannedCountMap = scannedData.reduce((acc, item) => {
          const key = `${item.styleNumber}_${item.size}`;
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {});

        return prevRecords.map((record) => {
          const key = `${record.style_number}_${record.size}`;
          if (scannedCountMap[key] > 0) {
            scannedCountMap[key]--; // Decrement count to prevent over-matching
            return { ...record, status: 'Found' };
          }
          return record;
        });
      });
    }
  }, [scannedData, picklistRecords]);

  useEffect(() => {
    if (barcodeInputRef.current) {
      barcodeInputRef.current.focus();
    }
  }, []);

  const unmatchedItems = picklistRecords
    .filter((record) => record.status !== 'Found')
    .filter(
      (record) =>
        searchTerm === '' ||
        record.style_number.toString().toLowerCase().includes(searchTerm.toLowerCase())
    );

  // Filter matched items (status is "Found")
  const matchedItems = picklistRecords.filter((record) => record.status === 'Found');

  // **************************** ALTERATION HANDLE ************************************
  const handleAlterationSize = async (data, id, status) => {
    try {
      // Get the order ID for this specific row
      const rowOrderId = rowOrderIds[id];

      if (!rowOrderId) {
        alert('Please enter an order ID for this item');
        return;
      }

      console.log('Processing order ID:', rowOrderId);
      console.log('Looking for style:', data.styleNumber);

      // Fetch rack space data for this specific order ID
      const rackData = await fetchOrderIdMapping(rowOrderId);

      console.log('Rack Data received:', rackData);
      console.log('Rack Data length:', rackData?.length);

      if (!rackData || rackData.length === 0) {
        // alert('No rack space data found for this order ID But Status Remarked With Alter');
        // const userConfirmation = window.confirm('Are you sure want to remark with alter');
        // if (!userConfirmation) return;
        updateStatus(id, status);
        return;
      }

      // Find the specific rack data for this style
      // Convert both to numbers for comparison
      const currentStyleNumber = Number(data.styleNumber);
      const matchingRackItem = rackData.find((item) => {
        const itemStyleNumber = Number(item.style_number);
        console.log(`Comparing: ${itemStyleNumber} with ${currentStyleNumber}`);
        return itemStyleNumber === currentStyleNumber;
      });

      console.log('Matching rack item:', matchingRackItem);

      if (!matchingRackItem) {
        alert(`No rack space data found for style ${data.styleNumber} in order ${rowOrderId}`);
        setOrderId('');
        return;
      }

      if (!matchingRackItem.rack_space) {
        alert(`Rack space not available for style ${data.styleNumber} in order ${rowOrderId}`);
        setOrderId('');
        return;
      }

      // Create alter entry
      const alterNewEntry = {
        sku: `${data.styleNumber}-${matchingRackItem.size}`,
        styleNumber: data.styleNumber,
        size: data.size, // Original size from picklist
        rack_space: matchingRackItem.rack_space || 'Virtual',
        alter_size: matchingRackItem.size || 'NA', // The size from rack space
        order_id: rowOrderId,
        timestamp: new Date().toISOString(),
      };

      console.log('Alter entry created:', alterNewEntry);

      // Update alter scanned data
      const alteredData = [alterNewEntry, ...alterScannedData];
      setAlterScannedData(alteredData);
      localStorage.setItem('alterScannedData', JSON.stringify(alteredData));

      // Update status to "Alter"
      updateStatus(id, status);

      // Clear the order ID for this row
      setRowOrderIds((prev) => {
        const newState = { ...prev };
        delete newState[id];
        return newState;
      });
    } catch (error) {
      console.error('Failed to update alteration size:', error);
      alert('Error processing alteration. Please try again.');
    }
  };

  // Handler for row-specific order ID changes
  const handleRowOrderIdChange = (id, value) => {
    setRowOrderIds((prev) => ({
      ...prev,
      [id]: value,
    }));
  };

  return (
    <>
      <div className=" mt-15 grid grid-cols-3 sm:flex-row gap-4 p-6 bg-gray-50 rounded-lg  border border-gray-200">
        <div className="flex flex-col sm:flex-row gap-4 flex-grow">
          <div className="flex-1">
            <label htmlFor="picklist-id" className="block text-sm font-medium text-gray-700 mb-1">
              Picklist ID
            </label>
            <input
              id="picklist-id"
              type="text"
              placeholder="Scan picklist ID"
              onChange={(e) => setPicklistId(e.target.value)}
              value={picklistId}
              className="w-full bg-white py-2.5 px-4 rounded-md border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-150"
            />
          </div>

          <div className="flex-1">
            <label htmlFor="employee-id" className="block text-sm font-medium text-gray-700 mb-1">
              Employee ID
            </label>
            <input
              id="employee-id"
              type="text"
              placeholder="Scan or enter employee ID"
              onChange={(e) => setEmployeeId(e.target.value)}
              value={employeeId}
              className="w-full bg-white py-2.5 px-4 rounded-md border border-gray-300 focus:ring-2 focus:ring-green-500 focus:border-green-500 transition-all duration-150"
            />
          </div>
        </div>

        <div className="flex items-end sm:items-center">
          <button
            className={`flex items-center justify-center w-full sm:w-auto min-w-[150px] mt-5 py-2.5 px-6 rounded-md font-medium transition-all duration-200 ${
              scannedData.length === 0 || !picklistId || !employeeId
                ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                : 'bg-green-600 text-white hover:bg-green-700 shadow-sm hover:shadow-md'
            }`}
            disabled={scannedData.length === 0 || !picklistId || !employeeId}
            onClick={scanComplete}
          >
            {syncing ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  ></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                Syncing {syncProgress}%
              </>
            ) : (
              'Scan Complete'
            )}
          </button>

          <div className="flex items-center gap-2 ml-10 mt-4">
            <div className="relative">
              <input
                type="text"
                placeholder="Search by style number..."
                className="pl-8 pr-4 py-2 border rounded-lg text-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <svg
                className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                className="p-2 border rounded shadow bg-red-100 cursor-pointer hover:bg-red-200 text-red-500 hover:text-red-700 "
                title="Clear search"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-4 w-4"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>
            )}
          </div>
        </div>

        {showSuccess && (
          <div className="flex items-center text-green-600 bg-green-50 px-4 py-2 rounded-md border border-green-100 animate-fade-in">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 mr-2"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-medium">Data synced successfully!</span>
          </div>
        )}
      </div>

      {/* <div
        className={`w-full mx-auto p-2 grid grid-cols-1 md:grid-cols-3 gap-6 ${picklistId?.toString().length >= 5 && employeeId ? "block" : "hidden"
          }`}
      > */}

      <div
        className={`w-full mx-auto p-2 flex gap-2 ${
          picklistId?.toString().length >= 5 && employeeId ? 'block' : 'hidden'
        }`}
      >
        {/* Left Column - Scanner */}
        <div className="bg-white rounded-lg p-6 shadow w-md">
          <h1 className="text-2xl font-bold text-gray-800 mb-6">SKU Scanner</h1>

          {/* Barcode Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Scan Barcode or Enter Manually
            </label>
            <input
              ref={barcodeInputRef}
              type="text"
              value={skuInput}
              onChange={handleSkuInput}
              onKeyDown={(e) => e.key === 'Enter' && skuInput && processScannedSku(skuInput)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Scan barcode or enter SKU (e.g., 12020-3xl)"
            />
          </div>

          {/* Manual Entry Section */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h2 className="text-lg font-semibold mb-3">Manual Entry</h2>

            <div className="mb-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Style Number (5 digits)
              </label>

              <input
                type="text"
                value={manualStyle}
                onChange={(e) => setManualStyle(e.target.value)}
                maxLength={5}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                placeholder="Enter 5-digit style number"
              />
            </div>

            <div className="mb-3">
              <label className="block text-sm font-medium text-gray-700 mb-1">Size</label>
              <select
                value={selectedSize}
                onChange={(e) => setSelectedSize(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              >
                {sizes.map((size) => (
                  <option key={size} value={size}>
                    {size.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleManualSubmit}
              className="w-full py-2 px-4 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              disabled={!manualStyle || manualStyle.length !== 5}
            >
              Add Entry
            </button>
          </div>

          {/* Scanned Items List */}
          <div className="mt-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-semibold">Recent Scans</h2>
              <button onClick={clearData} className="text-sm text-red-600 hover:text-red-800">
                Clear All
              </button>
            </div>

            <>
              {scannedData.length === 0 ? (
                <p className="text-gray-500 text-center py-4">No items scanned yet</p>
              ) : (
                <div className="max-h-64 overflow-y-auto rounded-lg">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          SKU
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Size
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Time
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {scannedData
                        .slice()
                        .reverse()
                        .map((item, index) => (
                          <tr key={index} className="hover:bg-gray-50">
                            <td className="px-3 py-2 whitespace-nowrap text-sm font-mono">
                              {item.styleNumber}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-sm">
                              {item.size.toUpperCase()}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-500">
                              {new Date(item.timestamp).toLocaleTimeString()}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap text-sm">
                              <button
                                onClick={() => deleteEntry(scannedData.length - 1 - index)}
                                className="text-red-600 hover:text-red-800"
                                title="Delete this entry"
                              >
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  className="h-5 w-5"
                                  viewBox="0 0 20 20"
                                  fill="currentColor"
                                >
                                  <path
                                    fillRule="evenodd"
                                    d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                                    clipRule="evenodd"
                                  />
                                </svg>
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          </div>
        </div>

        {/* ******************** Middle column  ********************* */}

        <div className={`w-md ${alterScannedData.length > 0 ? 'block' : 'hidden'}`}>
          {/* <AlterInput
            alterManualStyle={alterManualStyle}

            setAlterManualStyle={setAlterManualStyle}
            selectedSize={selectedSize}
            setSelectedSize={setSelectedSize}
            handleAlterManualSubmit={handleAlterManualSubmit}
            alterSelectedSize={alterSelectedSize}
            alterInputRef={alterInputRef}
            setAlterSelectedSize={setAlterSelectedSize} /> */}

          {/* Scanned Items List */}
          <div className="mt-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-semibold">Recent Alter Scans</h2>

              <button onClick={clearAlterData} className="text-sm text-red-600 hover:text-red-800">
                Clear All
              </button>
              {/* <button
                onClick={saveToMongoDB}
                className="text-sm text-red-600 hover:text-red-800"
              >
                sAVE
              </button> */}
            </div>
            {alterScannedData.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No items scanned yet</p>
            ) : (
              <div className="max-h-64 overflow-y-auto rounded-lg">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        SKU
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        Size
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        Time
                      </th>
                      <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {alterScannedData
                      .slice()
                      .reverse()
                      .map((item, index) => (
                        <tr key={index} className="hover:bg-gray-50">
                          <td className="px-3 py-2 whitespace-nowrap text-sm font-mono">
                            {item.styleNumber}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm">{item.size}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm text-gray-500">
                            {new Date(item.timestamp).toLocaleTimeString()}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm">
                            <button
                              onClick={() => deleteAlterEntry(scannedData.length - 1 - index)}
                              className="text-red-600 hover:text-red-800"
                              title="Delete this entry"
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-5 w-5"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
        {/* Right Column - Product Display and Items */}

        {loading && !scannedData.length > 0 ? (
          <p className="mt-20 text-center animate-pulse">Loading...</p>
        ) : (
          <div className="gap-4 flex">
            {/* Matched Items Section */}
            {matchedItems.length > 0 && (
              <div className="bg-white rounded-lg p-6 shadow w-md">
                <h2 className="text-xl font-bold text-gray-800 mb-4">
                  Found Items ({matchedItems.length})
                </h2>
                <div className="overflow-y-auto ">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Style
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Size
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {matchedItems.map((item, i) => (
                        <tr
                          key={`${item.style_number}-${item.size}-${i}`}
                          className="hover:bg-gray-50"
                        >
                          <td className="px-3 py-2 whitespace-nowrap text-sm font-mono">
                            {item.style_number}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm">
                            {item.size.toUpperCase()}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm text-green-600 font-semibold">
                            Found
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Unmatched Items Section */}

            {unmatchedItems.length > 0 ? (
              <div className="bg-white rounded-lg p-6 shadow w-xl">
                <div className="flex justify-between items-center mb-4">
                  <h2 className="text-xl font-bold text-gray-800">
                    Picklist Items ({unmatchedItems.length})
                  </h2>
                </div>
                <div className="overflow-y-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Style
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Size
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Status
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Order ID
                        </th>
                        <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {unmatchedItems.map((item, i) => (
                        <tr
                          key={`${item.style_number}-${item.size}${i}`}
                          className="hover:bg-gray-50"
                        >
                          <td className="px-3 py-2 whitespace-nowrap text-sm font-mono">
                            {item.style_number}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm">
                            {item.size.toUpperCase()}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm">{item.status}</td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm">
                            <input
                              type="text"
                              placeholder="Order ID"
                              value={rowOrderIds[item._id] || ''}
                              onChange={(e) => handleRowOrderIdChange(item._id, e.target.value)}
                              className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                            />
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap text-sm space-x-1">
                            <button
                              onClick={() => updateStatus(item._id, 'No Fabric')}
                              className="px-2 py-1 bg-red-100 text-red-800 text-xs rounded hover:bg-red-200"
                            >
                              No Fab
                            </button>
                            <button
                              onClick={() => updateStatus(item._id, 'Cutting')}
                              className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded hover:bg-yellow-200"
                            >
                              Cutting
                            </button>
                            <button
                              onClick={() =>
                                handleAlterationSize(
                                  {
                                    styleNumber: item.style_number,
                                    size: item.size,
                                  },
                                  item._id,
                                  'Alter'
                                )
                              }
                              disabled={!rowOrderIds[item._id]}
                              className={`px-4 py-2 rounded text-xs ${
                                rowOrderIds[item._id]
                                  ? 'bg-blue-600 text-white cursor-pointer hover:bg-blue-700'
                                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                              }`}
                            >
                              Alter
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div>No products found</div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default SkuScanner;
