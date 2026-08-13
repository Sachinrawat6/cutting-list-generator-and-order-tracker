import axios from "axios";

class RawMaterialService {
    constructor() {
        this.BASE_URL = "https://raw-material-backend.onrender.com";
    }
    async getStock() {
        try {
            const response = await axios.get(`${this.BASE_URL}/api/v1/stock`);
            return response.data;
        } catch (error) {
            console.log(`Failed to fetch stock details from database error :: ${error?.message || error}`)
            throw Error(error);
        }
    }
    async getStyleDetails() {
        try {
            const response = await axios.get(`${this.BASE_URL}/api/v1/style-details`);
            return response.data;
        } catch (error) {
            console.log(`Failed to fetch style details from database error :: ${error?.data || error}`)
            throw Error(error);
        }
    }


}

const rawMaterialService = new RawMaterialService();
export { rawMaterialService };