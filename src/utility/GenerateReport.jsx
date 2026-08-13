import axios from "axios";

// const BASE_URL = "https://picklist-backend.onrender.com/api/v1";
const BASE_URL = "https://picklist-backend.onrender.com/api/v1";
// const BASE_URL = "http://localhost:5000/api/v1"


const fetchPicklistResponseRecords = async (id) => {
    try {
        const response = await axios.get(`${BASE_URL}/picklist-responses/picklist-id?picklist_id=${id}`);
        const data = response?.data?.data || [];
        return data;
    }
    catch (err) {
        console.log("Error fetching picklist response records", err);
    }
}

const fetchPicklistRecords = async (id) => {
    try {
        const response = await axios.get(`${BASE_URL}/picklist/picklist-by-id?picklist_id=${Number(id)}`);
        const allRecords = response.data.data || [];
        return allRecords;
    } catch (err) {
        console.error("Error fetching picklist records:", err);
    }
};

const generateReport = async (id) => {
    const PICKLIST_RESPONSE_RECORDS = await fetchPicklistResponseRecords(id);
    const PICKLIST_RECORDS = await fetchPicklistRecords(id);

    // *******************************************************************************
    // *********************** size mapping for up and down stock *******************
    // *******************************************************************************
    const sizes = ["XXS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];

    const upDownSize = Object.fromEntries(
        sizes.map((size, i) => [
            size,
            {
                UP: sizes[i + 1] || size,   // stay at current if no higher size
                DOWN: sizes[i - 1] || size, // stay at current if no lower size
            },
        ])
    );
    // ************************ picklist records ********************************************************
    const picklist_actualSize = PICKLIST_RECORDS.filter((r) => !r.rackSpace?.toLowerCase().includes("virtual") && r.rackSpace?.toLowerCase() !== "virtual");
    const alterationSize = PICKLIST_RECORDS.filter((r) => r.rackSpace?.toLowerCase().includes("virtual"));

    // ************************************ picklist response records ***************************************

    // ****************************** FIRST STEP ************************************************************
    const picklist_response_actualSize = PICKLIST_RESPONSE_RECORDS.filter((r) => !r.rackSpace?.toLowerCase().includes("virtual"));
    const picklist_response_alterationSize = PICKLIST_RESPONSE_RECORDS.filter((r) => r.rackSpace?.toLowerCase().includes("virtual") && r.rackSpace?.toLowerCase() !== "virtual");

    const totalFound = PICKLIST_RESPONSE_RECORDS.filter((r) => r?.status?.toLowerCase() === "found")?.length;
    const totalAlter = PICKLIST_RESPONSE_RECORDS.filter((r) => r?.status?.toLowerCase() === "alter")?.length;


    const picklist_response_actualSize_found_pcs = picklist_response_actualSize.filter((r) => r.status?.toLowerCase() === "found");
    const expected_For_Found_But_Gone_Cutting = picklist_response_actualSize?.filter((r) => (r.status?.toLowerCase() !== "found" && r.status?.toLowerCase() !== "alter"));
    const expected_For_Actual_Size_But_Gone_Alteration = picklist_response_actualSize?.filter((r) => r.status?.toLowerCase() === "alter");

    const expected_pcs_found_qty = picklist_response_actualSize?.length;
    const actualFound_pcs_qty = picklist_response_actualSize_found_pcs?.length;
    const expected_For_Found_But_Gone_Cutting_qty = expected_For_Found_But_Gone_Cutting?.length;
    const expected_For_Actual_Size_But_Gone_Alteration_qty = expected_For_Actual_Size_But_Gone_Alteration?.length;


    // ********************************* SECOND STEP *******************************************************************
    // 1. FILTER Rack Space with virtual and not equal only virtual 
    // 2. Check for one size up stock and add ChanceFoundForUpSize record
    // 3. Check for one size down stock and add ChanceFroundDownSize record

    const upDownSizeStock = picklist_response_alterationSize?.reduce(
        (acc, r) => {
            const currentSize = r.size;
            const upSize = upDownSize[currentSize]?.UP;
            const downSize = upDownSize[currentSize]?.DOWN;

            // ✅ safely access related stock info
            const upStockInfo = r?.realated_stock?.[upSize];
            const downStockInfo = r?.realated_stock?.[downSize];

            // ✅ PRIORITY: First check UP size
            if (upSize && upStockInfo?.stock > 0) {
                acc.up.push({
                    ...r,
                    fromSize: currentSize,
                    toSize: upSize,
                    availableStock: upStockInfo.stock,
                    stockDirection: "UP",
                });
            }
            // ✅ Only check DOWN if no UP stock found
            else if (downSize && downStockInfo?.stock > 0) {
                acc.down.push({
                    ...r,
                    fromSize: currentSize,
                    toSize: downSize,
                    availableStock: downStockInfo.stock,
                    stockDirection: "DOWN",
                });
            }

            return acc;
        },
        { up: [], down: [] } // Initial accumulator
    );


    const expected_Cutting = PICKLIST_RECORDS.length - picklist_actualSize.length - upDownSizeStock.up.length - upDownSizeStock.down.length;
    const actual_Cutting = PICKLIST_RESPONSE_RECORDS?.filter((r) => r.status?.toLowerCase() === "cutting");

    // *****************************************************************************************************************
    // **************************************** THIRD STEP *********************************************************
    // *****************************************************************************************************************

    // 1 .TOTAL ORDERS 
    // 2.EXPECTED FOUND QTY & SKU, ACTUAL FOUND QTY & SKU
    // 3.EXPECTED CUTTING QTY & SKU, ACTUAL CUTTING QTY & SKU
    // 4.EXPECTED ALTER FOUND QTY & SKU , ACTUAL ALTER FOUND QTY & SKU

    const status = {
        totalOrders: PICKLIST_RECORDS?.length,
        totalFound,
        totalAlter,
        actualSizeFound: {
            "Expected_To_Found_Actual_Size_Qty": expected_pcs_found_qty,
            "Actual_Found_Qty": actualFound_pcs_qty,
            "Expected_For_Found_Exact_Size_But_Gone_Alteration_Qty": expected_For_Actual_Size_But_Gone_Alteration_qty,
            "Expected_For_Found_But_Gone_Cutting_Qty": expected_For_Found_But_Gone_Cutting_qty,
            "Expected_For_Found_Exact_Size_But_Gone_Alteration_Record": expected_For_Actual_Size_But_Gone_Alteration,
            "Expected_For_Found_But_Gone_Cutting_Qty_Record": expected_For_Found_But_Gone_Cutting
        },
        cutting: {
            "Expected_Cutting": expected_Cutting,
            "Actual_Cutting": actual_Cutting,
        },
        aleration_For_Up_Size: {
            Qty: upDownSizeStock.up?.filter((r) => r.status?.toLowerCase() !== "found" && r.status?.toLowerCase() !== "alter")?.length,
            records: upDownSizeStock.up?.filter((r) => r.status?.toLowerCase() !== "found" && r.status?.toLowerCase() !== "alter"),
        },
        aleration_For_Down_Size: {
            Qty: upDownSizeStock.down?.filter((r) => r.status?.toLowerCase() !== "found" && r.status?.toLowerCase() !== "alter")?.length,
            records: upDownSizeStock.down?.filter((r) => r.status?.toLowerCase() !== "found" && r.status?.toLowerCase() !== "alter"),
        },
        channel: PICKLIST_RECORDS[0]?.channel || "NA",
        employee_id: Number(PICKLIST_RESPONSE_RECORDS[0]?.employee_id) || 0,


    }

    try {
        const response = await axios.post(`${BASE_URL}/notification/send`, { status })
        console.log("Api Response", response);
    } catch (error) {
        console.log("Failed to send mail", error)
    }


    return status
}

export { generateReport }