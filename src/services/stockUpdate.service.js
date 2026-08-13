// import axios from "axios";
// import { rawMaterialService } from "./rawMaterial.service";

// const getAverageValue = (
//     average_xxs_xs,
//     average_s_m,
//     average_l_xl,
//     average_2xl_3xl,
//     average_4xl_5xl,
//     size
// ) => {
//     if (!size) return 0;

//     const sizeMap = {
//         XXS: average_xxs_xs,
//         XS: average_xxs_xs,
//         S: average_s_m,
//         M: average_s_m,
//         L: average_l_xl,
//         XL: average_l_xl,
//         "2XL": average_2xl_3xl,
//         "3XL": average_2xl_3xl,
//         "4XL": average_4xl_5xl,
//         "5XL": average_4xl_5xl,
//     };

//     return Number(sizeMap[size]) || 0;
// };

// const PICKLIST_URL = "https://picklist-backend.onrender.com/api/v1/picklist-history";

// const fetchStock = async () => {
//     try {
//         const response = await rawMaterialService.getStock();
//         console.log("Stock fetched successfully! ", response.data);
//         return response.data;
//     } catch (error) {
//         console.error(`Failed to fetch stock details :: error ${error?.message}`);
//         throw error;
//     }
// };

// /**
//  * Group orders by style number and size to handle duplicates properly
//  */
// const groupOrdersByStyleAndSize = (orders) => {
//     const grouped = {};

//     orders.forEach(order => {
//         const key = `${order.style_number}_${order.size}`;
//         if (!grouped[key]) {
//             grouped[key] = {
//                 style_number: order.style_number,
//                 size: order.size,
//                 count: 0
//             };
//         }
//         grouped[key].count++;
//     });

//     return Object.values(grouped);
// };

// export async function updateFabricStock(syncOrders, styleDetails, stock, RAW_STOCK_URL, sync_id, PICKLIST_ID) {
//     try {
//         // Check if stock already updated for this picklist
//         const picklist_history = await axios.get(`${PICKLIST_URL}/id?picklist_id=${PICKLIST_ID}`);
//         const data = picklist_history?.data?.data;

//         if (data?.stock_updated === 1) {
//             console.log("Stock already updated for this picklist.");
//             return stock;
//         }

//         console.log("Picklist history data:", data);
//     } catch (error) {
//         console.error("Failed to fetch picklist history:", error);
//         // Continue with stock update even if history check fails
//     }

//     // Fetch fresh stock data
//     let currentStock;
//     try {
//         currentStock = await fetchStock();
//         console.log("Current stock fetched:", currentStock.length, "items");
//     } catch (error) {
//         console.error("Failed to fetch stock. Using provided stock data.");
//         currentStock = stock || [];
//     }

//     let localStock = currentStock.map(s => ({ ...s }));

//     // Group orders by style_number and size to handle duplicates
//     const groupedOrders = groupOrdersByStyleAndSize(syncOrders);
//     console.log("Grouped orders:", groupedOrders);

//     // Create a map of style details for quick lookup
//     const styleDetailsMap = {};
//     styleDetails.forEach(style => {
//         const styleNum = Number(style.styleNumber);
//         if (!styleDetailsMap[styleNum]) {
//             styleDetailsMap[styleNum] = style;
//         }
//     });

//     // Collect all fabric updates with quantities
//     const fabricUpdatesMap = {}; // fabric_no -> total quantity to deduct

//     groupedOrders.forEach(group => {
//         const styleNum = Number(group.style_number);
//         const style = styleDetailsMap[styleNum];

//         if (!style) {
//             console.warn(`Style ${styleNum} not found in style details`);
//             return;
//         }

//         const styleFabrics = style.fabrics || [];
//         const fabricAvgs = style.fabricAvgDetails?.[0]?.fabrics || [];

//         styleFabrics.forEach((fab, idx) => {
//             const fabAvg = fabricAvgs[idx];
//             if (!fabAvg) {
//                 console.warn(`Fabric average not found for fabric ${fab.fabric_no} in style ${styleNum}`);
//                 return;
//             }

//             const avgPerItem = getAverageValue(
//                 fabAvg.average_xxs_xs,
//                 fabAvg.average_s_m,
//                 fabAvg.average_l_xl,
//                 fabAvg.average_2xl_3xl,
//                 fabAvg.average_4xl_5xl,
//                 group.size
//             );

//             if (avgPerItem <= 0) {
//                 console.warn(`Invalid average for fabric ${fab.fabric_no} size ${group.size}`);
//                 return;
//             }

//             const totalAvg = avgPerItem * group.count; // Multiply by duplicate count

//             if (!fabricUpdatesMap[fab.fabric_no]) {
//                 fabricUpdatesMap[fab.fabric_no] = 0;
//             }
//             fabricUpdatesMap[fab.fabric_no] += totalAvg;
//         });
//     });

//     console.log("Fabric updates summary:", fabricUpdatesMap);

//     // Prepare bulk update data
//     const updates = [];
//     const stockMap = {}; // For quick stock lookup

//     // Create stock map
//     localStock.forEach(item => {
//         stockMap[Number(item.fabricNumber)] = item;
//     });

//     Object.entries(fabricUpdatesMap).forEach(([fabricNo, totalDeduction]) => {
//         const fabricNoNum = Number(fabricNo);
//         const existingStock = stockMap[fabricNoNum];

//         if (!existingStock) {
//             console.warn(`No stock found for fabric ${fabricNo}`);
//             return;
//         }

//         const currentStockVal = Number(existingStock.availableStock || 0);

//         if (currentStockVal < totalDeduction) {
//             console.warn(`Insufficient stock for fabric ${fabricNo}: Available ${currentStockVal}, Required ${totalDeduction}`);
//             // You might want to handle this differently based on business rules
//         }

//         const newStock = Math.max(0, currentStockVal - totalDeduction);

//         // Update local copy
//         existingStock.availableStock = newStock;

//         updates.push({
//             id: existingStock._id,
//             availableStock: newStock,
//             fabricNumber: fabricNoNum // Adding for reference
//         });
//     });

//     if (updates.length === 0) {
//         console.warn("No stock updates to process.");
//         alert("No valid stock updates found");
//         return localStock;
//     }

//     console.log(`Preparing ${updates.length} stock updates`);

//     // Bulk update API call
//     try {
//         const res = await axios.put(`${RAW_STOCK_URL}/api/v1/stock/bulk-update`, {
//             updates,
//             picklist_id: PICKLIST_ID // Include picklist ID for tracking
//         });

//         console.log(`✅ Bulk update successful: ${updates.length} fabrics updated.`);
//         console.log("Server response:", res.data);

//         if (res.data?.data?.modifiedCount > 0) {
//             // Update picklist history to mark stock as updated
//             try {
//                 await axios.put(`${PICKLIST_URL}/update-stock-status/${PICKLIST_ID}`, {
//                     stock_updated: 1,
//                     updated_at: new Date().toISOString()
//                 });
//                 console.log("Picklist stock status updated");
//             } catch (updateError) {
//                 console.error("Failed to update picklist stock status:", updateError);
//             }
//         }

//     } catch (error) {
//         console.error("❌ Bulk update failed:", error.response?.data || error.message);
//         alert(`Stock update failed: ${error.response?.data?.message || error.message}`);
//     }

//     return localStock;
// }

import axios from 'axios';
import { rawMaterialService } from './rawMaterial.service';

const getAverageValue = (
  average_xxs_xs,
  average_s_m,
  average_l_xl,
  average_2xl_3xl,
  average_4xl_5xl,
  size
) => {
  if (!size) return 0;

  const sizeMap = {
    XXS: average_xxs_xs,
    XS: average_xxs_xs,
    S: average_s_m,
    M: average_s_m,
    L: average_l_xl,
    XL: average_l_xl,
    '2XL': average_2xl_3xl,
    '3XL': average_2xl_3xl,
    '4XL': average_4xl_5xl,
    '5XL': average_4xl_5xl,
  };

  return Number(sizeMap[size]) || 0;
};

const PICKLIST_URL = 'https://picklist-backend.onrender.com/api/v1/picklist-history';

const fetchStock = async () => {
  try {
    const response = await rawMaterialService.getStock();
    console.log('✅ Stock fetched successfully! Total items:', response.data?.length || 0);
    return response.data;
  } catch (error) {
    console.error(`❌ Failed to fetch stock details :: error ${error?.message}`);
    throw error;
  }
};

/**
 * Group orders by style number and size to handle duplicates properly
 */
const groupOrdersByStyleAndSize = (orders) => {
  const grouped = {};

  orders.forEach((order) => {
    const key = `${order.style_number}_${order.size}`;
    if (!grouped[key]) {
      grouped[key] = {
        style_number: order.style_number,
        size: order.size,
        count: 0,
        order_ids: [],
      };
    }
    grouped[key].count++;
    grouped[key].order_ids.push(order.order_id);
  });

  return Object.values(grouped);
};

export async function updateFabricStock(
  syncOrders,
  styleDetails,
  stock,
  RAW_STOCK_URL,
  sync_id,
  PICKLIST_ID
) {
  console.log('🔄 Starting fabric stock update...');
  console.log('📊 Orders to process:', syncOrders?.length || 0);
  console.log('📊 Style details available:', styleDetails?.length || 0);

  try {
    // Check if stock already updated for this picklist
    try {
      const picklist_history = await axios.get(`${PICKLIST_URL}/id?picklist_id=${PICKLIST_ID}`);
      const data = picklist_history?.data?.data;

      if (data?.stock_updated === 1) {
        console.log('✅ Stock already updated for this picklist.');
        return stock;
      }
      console.log('📋 Picklist history data:', data);
    } catch (error) {
      console.warn('⚠️ Failed to fetch picklist history:', error.message);
      // Continue with stock update even if history check fails
    }

    // Fetch fresh stock data
    let currentStock;
    try {
      currentStock = await fetchStock();
      console.log('✅ Current stock fetched:', currentStock?.length || 0, 'items');
    } catch (error) {
      console.error('❌ Failed to fetch stock. Using provided stock data.');
      currentStock = stock || [];
    }

    if (!currentStock || currentStock.length === 0) {
      console.error('❌ No stock data available!');
      alert('No stock data available. Please check inventory.');
      return stock;
    }

    let localStock = currentStock.map((s) => ({ ...s }));

    // Group orders by style_number and size to handle duplicates
    const groupedOrders = groupOrdersByStyleAndSize(syncOrders);
    console.log('📊 Grouped orders:', groupedOrders.length, 'groups');

    // Create a map of style details for quick lookup
    const styleDetailsMap = {};
    styleDetails.forEach((style) => {
      const styleNum = Number(style.styleNumber);
      if (!styleDetailsMap[styleNum]) {
        styleDetailsMap[styleNum] = style;
      }
    });

    console.log('🔍 Style details map size:', Object.keys(styleDetailsMap).length);

    // Collect all fabric updates with quantities
    const fabricUpdatesMap = {}; // fabric_no -> { total, details }
    let stylesNotFound = [];
    let fabricsNotFound = [];

    groupedOrders.forEach((group) => {
      const styleNum = Number(group.style_number);
      const style = styleDetailsMap[styleNum];

      if (!style) {
        stylesNotFound.push(styleNum);
        console.warn(`⚠️ Style ${styleNum} not found in style details`);
        return;
      }

      const styleFabrics = style.fabrics || [];
      const fabricAvgs = style.fabricAvgDetails?.[0]?.fabrics || [];

      if (styleFabrics.length === 0) {
        console.warn(`⚠️ No fabrics found for style ${styleNum}`);
        return;
      }

      styleFabrics.forEach((fab, idx) => {
        const fabAvg = fabricAvgs[idx];
        if (!fabAvg) {
          console.warn(
            `⚠️ Fabric average not found for fabric ${fab.fabric_no} in style ${styleNum}`
          );
          return;
        }

        const avgPerItem = getAverageValue(
          fabAvg.average_xxs_xs,
          fabAvg.average_s_m,
          fabAvg.average_l_xl,
          fabAvg.average_2xl_3xl,
          fabAvg.average_4xl_5xl,
          group.size
        );

        if (avgPerItem <= 0) {
          console.warn(
            `⚠️ Invalid average (${avgPerItem}) for fabric ${fab.fabric_no}, size ${group.size}`
          );
          return;
        }

        const totalAvg = Number((avgPerItem * group.count).toFixed(2));

        if (!fabricUpdatesMap[fab.fabric_no]) {
          fabricUpdatesMap[fab.fabric_no] = {
            total: 0,
            details: [],
          };
        }
        fabricUpdatesMap[fab.fabric_no].total += totalAvg;
        fabricUpdatesMap[fab.fabric_no].details.push({
          style: styleNum,
          size: group.size,
          count: group.count,
          avgPerItem: avgPerItem,
          total: totalAvg,
        });
      });
    });

    if (stylesNotFound.length > 0) {
      console.warn(`⚠️ Styles not found in style details:`, [...new Set(stylesNotFound)]);
    }

    console.log(
      '📊 Fabric updates summary:',
      Object.keys(fabricUpdatesMap).length,
      'fabrics to update'
    );
    console.log('📊 Fabric updates details:', JSON.stringify(fabricUpdatesMap, null, 2));

    // Prepare bulk update data
    const updates = [];
    const stockMap = {}; // For quick stock lookup
    const fabricsNotFoundInStock = [];

    // Create stock map
    localStock.forEach((item) => {
      stockMap[Number(item.fabricNumber)] = item;
    });

    console.log('📊 Stock map size:', Object.keys(stockMap).length);

    Object.entries(fabricUpdatesMap).forEach(([fabricNo, data]) => {
      const fabricNoNum = Number(fabricNo);
      const existingStock = stockMap[fabricNoNum];

      if (!existingStock) {
        fabricsNotFoundInStock.push(fabricNo);
        console.warn(`⚠️ No stock found for fabric ${fabricNo}`);
        return;
      }

      const currentStockVal = Number(existingStock.availableStock || 0);
      const totalDeduction = Number(data.total);

      if (currentStockVal < totalDeduction) {
        console.warn(
          `⚠️ INSUFFICIENT STOCK for fabric ${fabricNo}: Available ${currentStockVal}, Required ${totalDeduction}`
        );
        // You might want to alert the user here
      }

      const newStock = Math.max(0, Number((currentStockVal - totalDeduction).toFixed(2)));

      // Update local copy
      existingStock.availableStock = newStock;

      updates.push({
        id: existingStock._id,
        fabricNumber: fabricNoNum,
        availableStock: newStock,
        oldStock: currentStockVal,
        deduction: totalDeduction,
      });

      console.log(
        `📊 Fabric ${fabricNo}: ${currentStockVal} → ${newStock} (Deduct: ${totalDeduction})`
      );
    });

    if (fabricsNotFoundInStock.length > 0) {
      console.warn(`⚠️ Fabrics not found in stock:`, [...new Set(fabricsNotFoundInStock)]);
    }

    if (updates.length === 0) {
      console.error('❌ No stock updates to process!');
      console.error('Fabric updates map:', fabricUpdatesMap);
      alert('No valid stock updates found. Please check style details and fabric mappings.');
      return localStock;
    }

    console.log(`📊 Preparing ${updates.length} stock updates:`, updates);

    // Bulk update API call
    try {
      console.log('🔄 Sending bulk update to server...');
      const res = await axios.put(
        `${RAW_STOCK_URL}/api/v1/stock/bulk-update`,
        {
          updates,
          picklist_id: PICKLIST_ID, // Include picklist ID for tracking
        },
        {
          timeout: 30000, // 30 second timeout
        }
      );

      console.log('✅ Server response:', res.data);

      if (res.data?.data?.modifiedCount > 0) {
        console.log(`✅ Bulk update successful: ${res.data.data.modifiedCount} fabrics updated.`);
      } else {
        console.warn('⚠️ No fabrics were updated. Modified count: 0');
        // Check if the API response indicates an error
        if (res.data?.message) {
          console.warn('Server message:', res.data.message);
        }
      }
    } catch (error) {
      console.error('❌ Bulk update failed!');
      console.error('Error details:', error.message);
      if (error.response) {
        console.error('Response status:', error.response.status);
        console.error('Response data:', error.response.data);
        console.error('Response headers:', error.response.headers);
      }
      alert(`Stock update failed: ${error.response?.data?.message || error.message}`);
    }

    console.log('✅ Fabric stock update process completed');
    return localStock;
  } catch (error) {
    console.error('❌ Fatal error in updateFabricStock:', error);
    console.error('Error stack:', error.stack);
    alert(`Fatal error updating stock: ${error.message}`);
    throw error;
  }
}

// Add this function to verify stock update
export async function verifyStockUpdate(PICKLIST_ID) {
  try {
    console.log('🔍 Verifying stock update for picklist:', PICKLIST_ID);

    const response = await axios.get(`${PICKLIST_URL}/id?picklist_id=${PICKLIST_ID}`);
    const data = response?.data?.data;

    if (data?.stock_updated === 1) {
      console.log('✅ Stock update verified! Picklist stock_updated = 1');
      return true;
    } else {
      console.warn('⚠️ Stock update NOT verified. stock_updated =', data?.stock_updated);
      return false;
    }
  } catch (error) {
    console.error('❌ Failed to verify stock update:', error.message);
    return false;
  }
}
