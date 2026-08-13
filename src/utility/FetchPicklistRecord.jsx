import axios from 'axios';

// const API_BASE_URL = 'https://app.nocodb.com/api/v2/tables/mbce0t4pf72vu3j/records';
// const API_TOKEN = '-0XAccEvsn8koGW5MKQ79LoPj07lxk_1ldqDmuv1';
// const API_BASE_URL = "https://app.nocodb.com/api/v2/tables/myipl50xpu0bzad/records";
// const API_TOKEN = "zU7yXXkxGzNBeDSxTAnrjRN5_UNPxPfqhSSx5tF7";

// export const fetchOrdersFromPicklistResponse = async (picklistId) => {
//   const allOrders = [];
//   let offset = 0;
//   const limit = 100;

//   try {
//     while (true) {
//       const url = `${API_BASE_URL}?where=(picklist_id,eq,${Number(picklistId)})&limit=${limit}&offset=${offset}`;

//       const response = await axios.get(url, {
//         headers: {
//           'xc-token': API_TOKEN,
//         },
//       });

//       const fetchedOrders = response.data.list || [];
//       allOrders.push(...fetchedOrders);

//       if (fetchedOrders.length < limit) {
//         // No more pages to fetch
//         break;
//       }

//       offset += limit;
//     }

//     // console.log(allOrders)
//     return allOrders;
//   } catch (err) {
//     console.error('Error fetching orders:', err);
//     throw new Error('Failed to fetch orders');
//   }
// };



export const fetchOrdersFromPicklistResponse = async (picklistId) => {
  if (!picklistId) {
    alert("Please scan picklist id");
    return;
  }


  try {
    const response = await axios.get(`https://picklist-backend.onrender.com/api/v1/picklist-responses/picklist-id?picklist_id=${picklistId}`);
    return response?.data?.data;
  } catch (err) {
    console.error('Error fetching orders:', err);
    throw new Error('Failed to fetch orders');

  }
}