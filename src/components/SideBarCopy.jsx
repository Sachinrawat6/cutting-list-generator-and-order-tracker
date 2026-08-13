import React, { useEffect, useState } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import UploadOptions from './UploadOptions';
import syncOrdersToNocoDb from '../utility/SyncOrderToNocoDb';
import axios from 'axios';
import { useGlobalContext } from '../context/PicklistRecordContext';
import { fetchstyleDetailsFromGoogleSheet } from '../services/googleSheet.service';
import { rawMaterialService } from '../services/rawMaterial.service';
import { updateFabricStock, verifyStockUpdate } from '../services/stockUpdate.service';
import { useParams } from 'react-router-dom';
import {
  UPDATE_ACCESSORY_STOCK,
  UPDATE_PICKLIST_HISTORY,
} from '../services/picklist_history.service';

const SideBar = ({ syncOrders, picklistRecords }) => {
  const { loading, coordsData } = useGlobalContext();
  const [showDropdown, setShowDropdown] = useState(false);
  const [alterSyncOrders, setAlterSyncOrder] = useState([]);
  const [patternLoading, setPatternLoading] = useState(false);
  const [serviceLoading, setServiceLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [googleSheetPatternData, setGoogleSheetPatternData] = useState([]);
  const [stock, setStock] = useState([]);
  const [styleDetails, setStyleDetails] = useState([]);
  const [isGoogleSheetLoaded, setIsGoogleSheetLoaded] = useState(false);
  const [isDataReady, setIsDataReady] = useState(false);

  const { sync_id, picklist_id, source } = useParams();
  console.log(styleDetails.length);

  // Counts
  const pendingCount = syncOrders?.filter((o) => o.status === 'pending')?.length || 0;
  const shippedCount = syncOrders?.filter((o) => o.status === 'shipped')?.length || 0;
  const alterCount =
    picklistRecords?.filter((o) => o.status?.toLowerCase() === 'alter')?.length || 0;
  const qrAlterCount = syncOrders?.filter((o) => o.status === 'shipped')?.length || 0;
  const noFabricCount =
    picklistRecords?.filter((o) => o.status?.toLowerCase() === 'no fabric')?.length || 0;

  const RAW_STOCK_URL = 'https://raw-material-backend.onrender.com';
  const PICKLIST_STATUS_UPDATE =
    'https://picklist-backend.onrender.com/api/v1/alteration/update_cutting';

  const sizes = ['XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];

  // ==================== DATA FETCHING ====================

  const fetchStock = async () => {
    setServiceLoading(true);
    try {
      const response = await rawMaterialService.getStock();
      setStock(response.data || []);
      console.log('✅ Stock fetched:', response.data?.length || 0, 'items');
      return response.data || [];
    } catch (error) {
      console.error('❌ Failed to fetch stock:', error?.message);
      return [];
    } finally {
      setServiceLoading(false);
    }
  };

  const fetchStyleDetails = async () => {
    setServiceLoading(true);
    try {
      const response = await rawMaterialService.getStyleDetails();
      setStyleDetails(response.data || []);
      console.log('✅ Style details fetched:', response.data?.length || 0, 'items');
      return response.data || [];
    } catch (error) {
      console.error('❌ Failed to fetch style details:', error?.message);
      return [];
    } finally {
      setServiceLoading(false);
    }
  };

  const fetchGoogleSheetData = async () => {
    setPatternLoading(true);
    try {
      const response = await fetchstyleDetailsFromGoogleSheet();
      setGoogleSheetPatternData(response || []);
      setIsGoogleSheetLoaded(true);
      console.log('✅ Google Sheet data loaded:', response?.length || 0, 'items');
      return response || [];
    } catch (error) {
      console.error('❌ Failed to fetch Google Sheet data:', error);
      setIsGoogleSheetLoaded(false);
      return [];
    } finally {
      setPatternLoading(false);
    }
  };

  // ==================== DATA READY CHECK ====================

  const ensureDataIsReady = async () => {
    console.log('🔄 Checking if all data is ready...');

    let currentStyleDetails = styleDetails;
    let currentStock = stock;
    let currentGoogleSheet = googleSheetPatternData;

    // Check style details
    if (!currentStyleDetails || currentStyleDetails.length === 0) {
      console.log('🔄 Style details not loaded, fetching now...');
      currentStyleDetails = await fetchStyleDetails();
      // Update state
      setStyleDetails(currentStyleDetails);
    }

    // Check stock
    if (!currentStock || currentStock.length === 0) {
      console.log('🔄 Stock not loaded, fetching now...');
      currentStock = await fetchStock();
      // Update state
      setStock(currentStock);
    }

    // Check Google Sheet data
    if (!currentGoogleSheet || currentGoogleSheet.length === 0) {
      console.log('🔄 Google Sheet data not loaded, fetching now...');
      currentGoogleSheet = await fetchGoogleSheetData();
      // Update state
      setGoogleSheetPatternData(currentGoogleSheet);
    }

    const isReady = currentStyleDetails?.length > 0 && currentStock?.length > 0;

    console.log('✅ Data ready status:', isReady);
    console.log(`  - Style details: ${currentStyleDetails?.length || 0} items`);
    console.log(`  - Stock: ${currentStock?.length || 0} items`);
    console.log(`  - Google Sheet: ${currentGoogleSheet?.length || 0} items`);

    setIsDataReady(isReady);
    return isReady;
  };

  // Pre-load all data on mount
  useEffect(() => {
    const preloadData = async () => {
      console.log('🔄 Pre-loading all data...');
      try {
        await Promise.all([fetchStyleDetails(), fetchStock(), fetchGoogleSheetData()]);
        setIsDataReady(true);
        console.log('✅ All data pre-loaded successfully');
      } catch (error) {
        console.error('❌ Failed to pre-load data:', error);
      }
    };
    preloadData();
  }, []);

  // ==================== HELPER FUNCTIONS ====================

  const ensureGoogleSheetData = async () => {
    if (isGoogleSheetLoaded && googleSheetPatternData.length > 0) {
      return true;
    }
    console.log('🔄 Google Sheet data not loaded, fetching now...');
    try {
      await fetchGoogleSheetData();
      return googleSheetPatternData.length > 0;
    } catch (error) {
      console.error('❌ Failed to load Google Sheet data:', error);
      return false;
    }
  };

  const mergeByStyleAndSize = (arr1, arr2) => {
    const map = {};
    for (const order of arr2) {
      map[order.order_id] = { ...order, matched_items: [] };
    }
    const groupedOrders = {};
    for (const order of arr2) {
      const key = `${order.style_number}_${order.size}`;
      if (!groupedOrders[key]) groupedOrders[key] = [];
      groupedOrders[key].push(order.order_id);
    }
    const usedOrders = {};
    for (const item of arr1) {
      const key = `${item.style_number}_${item.size}`;
      const orderIds = groupedOrders[key];
      if (orderIds && orderIds.length > 0) {
        const idx = usedOrders[key] || 0;
        const order_id = orderIds[idx % orderIds.length];
        map[order_id].matched_items.push(item);
        usedOrders[key] = idx + 1;
      } else {
        map['unmatched'] = map['unmatched'] || [];
        map['unmatched'].push(item);
      }
    }
    return map;
  };

  const getSplitParentStyle = (styleNumber) => {
    return (
      picklistRecords?.find((r) => r.style_number === Number(styleNumber) && r.isSplit === 'true')
        ?.parentStyle || 'NA'
    );
  };

  // ==================== STOCK UPDATE FUNCTIONS ====================

  const handleStockUpdate = async (retryCount = 0) => {
    const maxRetries = 3;
    const retryDelay = 3000;

    try {
      // ✅ Ensure data is loaded
      await ensureDataIsReady();

      const filteredRecord = syncOrders?.filter((o) => o.status?.toLowerCase() === 'pending') || [];
      if (filteredRecord.length === 0) {
        console.log('No pending orders for stock update');
        return true;
      }

      console.log(`🔄 Updating fabric stock for ${filteredRecord.length} orders...`);
      console.log(`📊 Style details available: ${styleDetails?.length || 0} items`);
      console.log(`📊 Stock available: ${stock?.length || 0} items`);

      // Check if style exists in styleDetails before updating
      const missingStyles = [];
      filteredRecord.forEach((order) => {
        const styleNum = Number(order.style_number);
        const found = styleDetails.some((s) => Number(s.styleNumber) === styleNum);
        if (!found) {
          missingStyles.push(styleNum);
        }
      });

      if (missingStyles.length > 0) {
        console.warn('⚠️ Some styles not found in styleDetails:', missingStyles);
        console.warn('⚠️ These styles will not have stock deducted:', missingStyles);
      }

      const result = await updateFabricStock(
        filteredRecord,
        styleDetails, // ✅ Now this will have data
        stock, // ✅ Now this will have data
        RAW_STOCK_URL,
        sync_id,
        picklist_id
      );
      console.log('✅ Fabric stock updated successfully');
      return true;
    } catch (error) {
      console.error(
        `❌ Fabric stock update failed (Attempt ${retryCount + 1}/${maxRetries}):`,
        error.message
      );

      if (retryCount < maxRetries) {
        console.log(`Retrying in ${retryDelay / 1000} seconds...`);
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        return handleStockUpdate(retryCount + 1);
      }
      throw error;
    }
  };

  const picklist_update = async (retryCount = 0) => {
    const maxRetries = 5;
    const retryDelay = 3000;

    try {
      // ✅ CRITICAL: Ensure data is loaded first
      const isDataReady = await ensureDataIsReady();
      if (!isDataReady) {
        console.error('❌ Data not ready for stock update');
        throw new Error('Style details or stock data not loaded');
      }

      const filteredRecord = syncOrders?.filter((o) => o.status?.toLowerCase() === 'pending') || [];
      if (filteredRecord.length === 0) {
        console.log('No pending styles found for accessory stock update');
        return true;
      }

      console.log(`🔄 Updating accessory stock for ${filteredRecord.length} styles...`);
      console.log(`📊 Style details available: ${styleDetails?.length || 0} items`);
      console.log(`📊 Stock available: ${stock?.length || 0} items`);

      const styleNumbers = filteredRecord.map((style) => style.style_number);
      await UPDATE_ACCESSORY_STOCK(picklist_id, styleNumbers);
      console.log('✅ Accessory stock updated successfully');

      // Update fabric stock with proper data
      await handleStockUpdate();
      console.log('✅ Fabric stock updated successfully');

      return true;
    } catch (error) {
      console.error(
        `❌ Stock update failed (Attempt ${retryCount + 1}/${maxRetries}):`,
        error.message
      );

      if (retryCount < maxRetries) {
        console.log(`Retrying in ${retryDelay / 1000} seconds...`);
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        return picklist_update(retryCount + 1);
      }
      throw error;
    }
  };

  const updateAlterationCuttingStatus = async (id, retryCount = 0) => {
    const maxRetries = 3;
    const retryDelay = 2000;

    try {
      const response = await axios.put(
        PICKLIST_STATUS_UPDATE,
        { picklist_id: Number(id) },
        {
          timeout: 30000,
        }
      );
      console.log('✅ Picklist alteration status updated');
      return response;
    } catch (error) {
      console.error(
        `❌ Failed to update alteration status (Attempt ${retryCount + 1}/${maxRetries}):`,
        error.message
      );

      if (retryCount < maxRetries) {
        console.log(`Retrying in ${retryDelay / 1000} seconds...`);
        await new Promise((resolve) => setTimeout(resolve, retryDelay));
        return updateAlterationCuttingStatus(id, retryCount + 1);
      }
      throw error;
    }
  };

  // ==================== PDF / CSV EXPORT FUNCTIONS ====================

  const exportToPDF = async (data, patternData, fileName = 'Cutting_List') => {
    if (!data || data.length === 0) {
      alert('No data available to generate PDF');
      return;
    }

    // Ensure pattern data is loaded
    if (patternData.length === 0) {
      await ensureGoogleSheetData();
      if (googleSheetPatternData.length === 0) {
        alert('Unable to load pattern data. Please try again.');
        return;
      }
    }

    const dataToUse = patternData.length > 0 ? patternData : googleSheetPatternData;
    const summaryMap = {};

    data
      .filter((o) => o?.status?.toLowerCase()?.includes('pending'))
      .forEach((order) => {
        const style = Number(order.style_number);
        const size = order.size;
        const patternInfo = dataToUse.find((p) => Number(p.style_number) === style) || {};
        const pattern = patternInfo.pattern_number || 'NA';
        const styleType = patternInfo.style_type || 'NA';
        const styleParent =
          getSplitParentStyle(order.style_number) !== 'NA'
            ? getSplitParentStyle(order.style_number)
            : '';
        const key = `${pattern}-${style}`;

        if (!summaryMap[key]) {
          summaryMap[key] = {
            '#Pattern': pattern,
            Style: style,
            'Co-ord': styleParent,
            'Style Type': styleType,
            ...Object.fromEntries(sizes.map((s) => [s, 0])),
            Total: 0,
          };
        }

        if (summaryMap[key][size] !== undefined) {
          summaryMap[key][size]++;
          summaryMap[key]['Total']++;
        }
      });

    const sortedData = Object.values(summaryMap).sort((a, b) => {
      const aHasCoord = a['Co-ord'] ? 1 : 0;
      const bHasCoord = b['Co-ord'] ? 1 : 0;

      if (aHasCoord !== bHasCoord) return aHasCoord - bHasCoord;
      if (!aHasCoord && !bHasCoord) {
        const patternA = isNaN(a['#Pattern']) ? a['#Pattern'] : Number(a['#Pattern']);
        const patternB = isNaN(b['#Pattern']) ? b['#Pattern'] : Number(b['#Pattern']);
        return patternB - patternA;
      }
      if (aHasCoord && bHasCoord) {
        return (Number(a['Co-ord']) || 0) - (Number(b['Co-ord']) || 0);
      }
      return 0;
    });

    const tableData = sortedData.map((row) => [
      row['#Pattern'],
      row['Style'],
      row['Co-ord'],
      row['Style Type'],
      ...sizes.map((s) => row[s] || ''),
      row['Total'],
    ]);

    const totalRow = [
      'Grand Total',
      '',
      '',
      '',
      ...sizes.map((_, i) => tableData.reduce((sum, row) => sum + (parseInt(row[i + 4]) || 0), 0)),
      tableData.reduce((sum, row) => sum + (parseInt(row[sizes.length + 4]) || 0), 0),
    ];
    tableData.push(totalRow);

    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`${data[0]?.channel || ''} Cutting List Report`, 105, 15, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Date: ${new Date().toLocaleString()}`, 105, 22, { align: 'center' });

    autoTable(doc, {
      startY: 30,
      head: [['#Pattern', 'Style', 'Co-ord', 'Style Type', ...sizes, 'Total']],
      body: tableData,
      styles: { halign: 'center', lineWidth: 0.1, lineColor: 10 },
      headStyles: { fillColor: [52, 73, 94], textColor: [255, 255, 255] },
    });

    doc.save(`${fileName}_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  const exportSpecialStatusToPDF = (data, status, fileName) => {
    if (!data || data.length === 0) {
      alert('No data available');
      return;
    }

    const filteredData = data.filter((o) => o?.status?.toLowerCase() === status.toLowerCase());

    if (filteredData.length === 0) {
      alert(`No ${status} orders found`);
      return;
    }

    const tableData = filteredData.map((order) => [
      order.channel || 'NA',
      order.picklist_id || '',
      order.style_number || '',
      order.size || '',
    ]);

    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(`${status} Report`, 105, 15, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 105, 22, { align: 'center' });

    autoTable(doc, {
      startY: 30,
      head: [['Channel', 'Picklist ID', 'Style Number', 'Size']],
      body: tableData,
      styles: { halign: 'center', lineWidth: 0.1, lineColor: 10 },
      headStyles: { fillColor: [52, 73, 94], textColor: [255, 255, 255] },
    });

    doc.save(`${fileName}_${new Date().toISOString().split('T')[0]}.pdf`);
  };

  // ==================== QR CODE DOWNLOADS ====================

  const downloadQRCodeSheet = async () => {
    setDownloading(true);
    try {
      console.log('🔄 Starting QR Code Sheet generation...');

      // ✅ CRITICAL: Ensure ALL data is loaded first
      console.log('🔄 Ensuring all data is loaded...');
      const isDataReady = await ensureDataIsReady();

      if (!isDataReady) {
        alert(
          '❌ Required data (style details or stock) not loaded. Please refresh and try again.'
        );
        setDownloading(false);
        return;
      }

      console.log('✅ All data verified:');
      console.log(`  - Style details: ${styleDetails?.length || 0} items`);
      console.log(`  - Stock: ${stock?.length || 0} items`);
      console.log(`  - Google Sheet: ${googleSheetPatternData?.length || 0} items`);

      // 1. Ensure Google Sheet data is loaded
      const isGoogleDataLoaded = await ensureGoogleSheetData();
      if (!isGoogleDataLoaded) {
        alert('⚠️ Pattern data not loaded. Please refresh and try again.');
        setDownloading(false);
        return;
      }

      // 2. Update stock - MUST succeed
      console.log('🔄 Starting stock update...');
      try {
        await picklist_update();
        console.log('✅ Stock update completed successfully');
      } catch (stockError) {
        console.error('❌ Stock update failed:', stockError);
        alert(`❌ Stock update failed: ${stockError.message}`);
        setDownloading(false);
        return;
      }

      // 3. Verify stock update
      try {
        const isVerified = await verifyStockUpdate(picklist_id);
        if (!isVerified) {
          console.warn('⚠️ Stock update could not be verified');
          const continueAnyway = window.confirm(
            '⚠️ Stock update could not be verified. Continue with QR generation?'
          );
          if (!continueAnyway) {
            setDownloading(false);
            return;
          }
        } else {
          console.log('✅ Stock update verified successfully');
        }
      } catch (verifyError) {
        console.warn('⚠️ Stock verification failed:', verifyError.message);
      }

      // 4. Update non-critical items
      try {
        await UPDATE_PICKLIST_HISTORY(picklist_id);
        console.log('✅ Picklist history updated');
      } catch (error) {
        console.warn('⚠️ Picklist history update failed:', error.message);
      }

      try {
        await updateAlterationCuttingStatus(picklist_id);
        console.log('✅ Alteration status updated');
      } catch (error) {
        console.warn('⚠️ Alteration status update failed:', error.message);
      }

      // 5. Generate QR Code
      const foundOrders =
        syncOrders?.filter((order) => order.status?.toLowerCase().includes('pending')) || [];

      if (foundOrders.length === 0) {
        alert('No pending orders available for QR codes');
        setDownloading(false);
        return;
      }

      foundOrders.sort((a, b) => {
        const styleA = String(a.style_number || '').toLowerCase();
        const styleB = String(b.style_number || '').toLowerCase();
        return styleB.localeCompare(styleA);
      });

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
      const data = mergeByStyleAndSize(picklistRecords, syncOrders);

      foundOrders.forEach((order) => {
        const pattern =
          googleSheetPatternData.find((o) => Number(o.style_number) === order.style_number) || {};
        const row = [
          `"${order.channel || 'NA'}"`,
          `"${order.style_number || ''}"`,
          `"${order.size || ''}"`,
          `"${pattern.color || 'Other'}"`,
          `"${data[order.order_id]?.matched_items?.[0]?.brand || ''}"`,
          `"${order.created_at || new Date().toLocaleString()}"`,
          `"${pattern.pattern_number || 'NA'}"`,
          `"${pattern.style_type || 'NA'}"`,
          `"${pattern.style_name || 'Qurvii Products'}"`,
          `"${getSplitParentStyle(order.style_number) !== 'NA' ? getSplitParentStyle(order.style_number) : ''}"`,
          `"${pattern.style_2 || ''}"`,
          `"${pattern.accessory1 || ''}"`,
          `"${pattern.accessory2 || ''}"`,
          `"${pattern.wash_care || ''}"`,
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
      URL.revokeObjectURL(url);

      console.log('✅ QR Code Sheet downloaded successfully!');
      alert('✅ Stock updated and QR Code Sheet generated successfully!');
    } catch (error) {
      console.error('❌ Error in downloadQRCodeSheet:', error);
      alert(`❌ Error generating QR Code Sheet: ${error.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const downloadAlterationQRCodeSheet = async () => {
    setDownloading(true);
    try {
      console.log('🔄 Starting Alteration QR Code Sheet generation...');

      const isDataLoaded = await ensureGoogleSheetData();
      if (!isDataLoaded) {
        alert('⚠️ Pattern data not loaded. Please refresh and try again.');
        setDownloading(false);
        return;
      }

      const foundOrders =
        syncOrders?.filter((order) => order.status?.toLowerCase().includes('shipped')) || [];

      if (foundOrders.length === 0) {
        alert('No shipped orders available for QR codes');
        setDownloading(false);
        return;
      }

      foundOrders.sort((a, b) => {
        const styleA = String(a.style_number || '').toLowerCase();
        const styleB = String(b.style_number || '').toLowerCase();
        return styleB.localeCompare(styleA);
      });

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
      const data = mergeByStyleAndSize(picklistRecords, syncOrders);

      foundOrders.forEach((order) => {
        const pattern =
          googleSheetPatternData.find((o) => Number(o.style_number) === order.style_number) || {};
        const row = [
          `"${order.channel || 'NA'} [ ALTER ]"`,
          `"${order.style_number || ''}"`,
          `"${order.size || ''}"`,
          `"${pattern.color || 'Other'}"`,
          `"${data[order.order_id]?.matched_items?.[0]?.brand || ''}"`,
          `"${order.created_at || new Date().toLocaleString()}"`,
          `"${pattern.pattern_number || 'NA'}"`,
          `"${pattern.style_type || 'NA'}"`,
          `"${pattern.style_name || 'Qurvii Products'}"`,
          `"${getSplitParentStyle(order.style_number) !== 'NA' ? getSplitParentStyle(order.style_number) : ''}"`,
          `"${pattern.style_2 || ''}"`,
          `"${pattern.accessory1 || ''}"`,
          `"${pattern.accessory2 || ''}"`,
          `"${pattern.wash_care || ''}"`,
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
      link.setAttribute(
        'download',
        `ALTER_QR_CODE_SHEET_${new Date().toISOString().split('T')[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      console.log('✅ Alteration QR Code Sheet downloaded successfully!');
    } catch (error) {
      console.error('❌ Error in downloadAlterationQRCodeSheet:', error);
      alert(`❌ Error generating Alteration QR Code Sheet: ${error.message}`);
    } finally {
      setDownloading(false);
    }
  };

  const downloadMRPTags = async (status, dataSource) => {
    setDownloading(true);
    try {
      console.log(`🔄 Downloading MRP Tags for status: ${status}`);

      const isDataLoaded = await ensureGoogleSheetData();
      if (!isDataLoaded) {
        alert('⚠️ Pattern data not loaded. Please refresh and try again.');
        setDownloading(false);
        return;
      }

      let foundOrders;

      if (
        status?.toLowerCase().trim() === 'alter' ||
        status?.toLowerCase().trim() === 'no fabric'
      ) {
        const confirm = window.confirm(
          `Are you sure you want to sync and download MRP tags for [ ${status.toUpperCase()} ] styles?`
        );
        if (!confirm) {
          setDownloading(false);
          return;
        }
        try {
          const alterData =
            dataSource?.filter((o) => o?.status?.toLowerCase().includes(status)) || [];
          const response = await syncOrdersToNocoDb(alterData, googleSheetPatternData);
          setAlterSyncOrder(response);
          foundOrders = response?.all_orders;
        } catch (error) {
          console.error('Error syncing orders:', error);
          foundOrders =
            dataSource?.filter((o) => o?.status?.toLowerCase() === status?.toLowerCase()) || [];
        }
      } else {
        foundOrders =
          dataSource?.filter((o) => o?.status?.toLowerCase() === status?.toLowerCase()) || [];
      }

      if (!foundOrders || foundOrders.length === 0) {
        alert(`No orders found with status "${status}"`);
        setDownloading(false);
        return;
      }

      foundOrders.sort((a, b) => {
        const styleA = String(a.style_number || '');
        const styleB = String(b.style_number || '');
        return styleB.localeCompare(styleA);
      });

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

      foundOrders.forEach((order) => {
        const pattern =
          googleSheetPatternData.find(
            (p) => Number(p.style_number) === Number(order.style_number)
          ) || {};
        const row = [
          `"${order.channel || 'NA'}"`,
          `"${order.style_number || ''}"`,
          `"${order.size || ''}"`,
          `"${pattern.color || 'Other'}"`,
          `"${order.brand || 'Qurvii'}"`,
          `"${order.created_at || new Date().toLocaleString()}"`,
          `"${pattern.pattern_number || 'NA'}"`,
          `"${pattern.style_type || 'NA'}"`,
          `"${pattern.style_name || 'Qurvii Products'}"`,
          `"${pattern.style_1 || ''}"`,
          `"${pattern.style_2 || ''}"`,
          `"${pattern.accessory1 || ''}"`,
          `"${pattern.accessory2 || ''}"`,
          `"${pattern.wash_care || ''}"`,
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
        `MRP_Tags_${status}_${new Date().toISOString().split('T')[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      console.log('✅ MRP Tags downloaded successfully!');
    } catch (error) {
      console.error('❌ Error in downloadMRPTags:', error);
      alert(`❌ Error downloading MRP tags: ${error.message}`);
    } finally {
      setDownloading(false);
    }
  };

  // ==================== RENDER ====================

  if (loading || serviceLoading || patternLoading || styleDetails.length === 0) {
    return (
      <div className="bg-white p-6 mt-15 rounded-lg shadow-sm border border-gray-100">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading data...</p>
            <p className="text-sm text-gray-400 mt-2">Please wait</p>
          </div>
        </div>
      </div>
    );
  }

  if (downloading) {
    return (
      <div className="bg-white p-6 mt-15 rounded-lg shadow-sm border border-gray-100">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Processing... Please wait</p>
            <p className="text-sm text-gray-400 mt-2">This may take a few moments</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white p-6 mt-15 rounded-lg shadow-sm border border-gray-100">
      {/* Reports Section */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Reports</h3>
        <div className="space-y-3">
          {/* Cutting Summary Button */}
          <button
            onClick={() => exportToPDF(syncOrders, googleSheetPatternData, 'Cutting Summary')}
            disabled={downloading}
            className="w-full flex items-center justify-between px-4 py-3 bg-yellow-50 border border-yellow-100 text-yellow-800 rounded-lg hover:bg-yellow-100 transition-colors duration-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Cutting Summary</span>
            <div className="flex items-center gap-2">
              <span className="bg-yellow-100 text-yellow-800 px-2 py-1 rounded-full text-xs">
                {pendingCount}
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 text-yellow-600"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </button>

          {/* MRP Tags Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowDropdown(!showDropdown)}
              disabled={downloading}
              className="w-full flex items-center justify-between px-4 py-3 bg-green-50 border border-green-100 text-green-800 rounded-lg hover:bg-green-100 transition-colors duration-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>Download Tags</span>
              <div className="flex items-center gap-2">
                <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs">
                  Cutting: {pendingCount}
                </span>
                <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">
                  Shipped: {shippedCount}
                </span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className={`h-5 w-5 text-green-600 transition-transform duration-200 ${showDropdown ? 'rotate-180' : ''}`}
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            </button>

            {showDropdown && (
              <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
                <ul className="py-1">
                  <li
                    onClick={() => {
                      downloadMRPTags('pending', syncOrders);
                      setShowDropdown(false);
                    }}
                    className="px-4 py-2 hover:bg-gray-50 cursor-pointer flex justify-between items-center text-sm"
                  >
                    <span>Cutting Tags</span>
                    <span className="bg-yellow-100 text-yellow-800 px-2 py-0.5 rounded-full text-xs">
                      {pendingCount}
                    </span>
                  </li>
                  <li
                    onClick={() => {
                      downloadMRPTags('shipped', syncOrders);
                      setShowDropdown(false);
                    }}
                    className="px-4 py-2 hover:bg-gray-50 cursor-pointer flex justify-between items-center text-sm"
                  >
                    <span>Shipped Tags</span>
                    <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full text-xs">
                      {shippedCount}
                    </span>
                  </li>
                </ul>
              </div>
            )}
          </div>

          {/* QR Code Sheet Button */}
          <button
            onClick={downloadQRCodeSheet}
            disabled={downloading}
            className="w-full flex items-center justify-between px-4 py-3 bg-purple-50 border border-purple-100 text-purple-800 rounded-lg hover:bg-purple-100 transition-colors duration-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>QR Code Sheet</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-purple-600"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Special Status Section */}
      <div className="mb-8">
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Special Status</h3>
        <div className="space-y-2">
          {source === 'alter' && (
            <button
              onClick={downloadAlterationQRCodeSheet}
              disabled={downloading}
              className="w-full flex items-center justify-between px-4 py-3 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition-colors duration-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>Alter QR CODE</span>
              <div className="flex items-center gap-2">
                <span className="bg-white/20 text-white px-2 py-1 rounded-full text-xs">
                  {qrAlterCount}
                </span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-5 w-5 text-white"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            </button>
          )}

          <button
            onClick={() => exportSpecialStatusToPDF(picklistRecords, 'alter', 'Alter_Report')}
            disabled={downloading}
            className="w-full flex items-center justify-between px-4 py-3 bg-red-50 border border-red-100 text-red-800 rounded-lg hover:bg-red-100 transition-colors duration-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>Alter Report (PDF)</span>
            <div className="flex items-center gap-2">
              <span className="bg-red-100 text-red-800 px-2 py-1 rounded-full text-xs">
                {alterCount}
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 text-red-600"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </button>

          <button
            onClick={() =>
              exportSpecialStatusToPDF(picklistRecords, 'no fabric', 'No_Fabric_Report')
            }
            disabled={downloading}
            className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 border border-gray-100 text-gray-800 rounded-lg hover:bg-gray-100 transition-colors duration-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>No Fabric Report (PDF)</span>
            <div className="flex items-center gap-2">
              <span className="bg-gray-100 text-gray-800 px-2 py-1 rounded-full text-xs">
                {noFabricCount}
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5 text-gray-600"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </button>

          <button
            onClick={() => downloadMRPTags('no fabric', picklistRecords)}
            disabled={downloading}
            className="w-full flex items-center justify-between px-4 py-3 bg-blue-50 border border-blue-100 text-blue-800 rounded-lg hover:bg-blue-100 transition-colors duration-200 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span>No Fabric Tags (CSV)</span>
            <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-xs">
              {noFabricCount}
            </span>
          </button>
        </div>
      </div>

      {/* Upload Options */}
      <div>
        <h3 className="text-lg font-semibold text-gray-800 mb-4">Upload</h3>
        <UploadOptions />
      </div>
    </div>
  );
};

export default SideBar;
