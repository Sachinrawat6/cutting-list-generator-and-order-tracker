import axios from 'axios';
// const API_URL = "http://localhost:5000/api/v1/picklist-history";
// const ACCESSORY_URL = "http://localhost:5000/api/v1/accessory";
const ACCESSORY_URL = 'https://raw-material-backend.onrender.com/api/v1/accessory';
const PICKLIST_URL = 'https://picklist-backend.onrender.com/api/v1/picklist-history';

const UPDATE_PICKLIST_HISTORY = async (PICKLIST_ID) => {
  try {
    const picklist_history = await axios.get(`${PICKLIST_URL}/id?picklist_id=${PICKLIST_ID}`);
    const data = picklist_history?.data?.data;
    if (data.stock_updated === 1) {
      console.log('Picklist history already updated.');
      return null;
    }
    const response = await axios.put(`${PICKLIST_URL}/update/${PICKLIST_ID}`);
    return response.data;
  } catch (error) {
    console.log('Failed to update picklist history', error);
  }
};

const UPDATE_ACCESSORY_STOCK = async (PICKLIST_ID, STYLE_NUMBERS) => {
  try {
    const picklist_history = await axios.get(`${PICKLIST_URL}/id?picklist_id=${PICKLIST_ID}`);
    const data = picklist_history?.data?.data;
    if (data.stock_updated === 1) {
      console.log('Accessory already updated.');
      return;
    }

    // console.log("Accessory updated");
    // console.log(data)
    const payload = !Array.isArray(STYLE_NUMBERS) ? [STYLE_NUMBERS] : STYLE_NUMBERS;
    const updatedResponse = await axios.post(`${ACCESSORY_URL}/update`, payload);
    console.log('Updated accessory stock :: ', updatedResponse);
    return updatedResponse;
  } catch (error) {
    console.log('Failed to update Accessory Stock error :: ', error);
  }
};
export { UPDATE_PICKLIST_HISTORY, UPDATE_ACCESSORY_STOCK };
