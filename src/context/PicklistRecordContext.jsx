import { createContext, useContext, useState, useEffect } from "react";
import axios from "axios";

// Create context
const PicklistRecordContext = createContext();

// Provider component
const PicklistRecordContextProvider = ({ children }) => {
  const [syncLogData, setSyncLogData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [colorLoding, setcLoading] = useState(false);
  const [error, setError] = useState(null);
  const [patterns, setPatterns] = useState([]);
  const [colors, setColors] = useState([]);
  const [coordsData, setCoordsData] = useState([]);
  const fetchSyncLogData = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axios.get(`https://picklist-backend.onrender.com/api/v1/picklist-history`);
      setSyncLogData(response.data?.data || []);
    } catch (err) {
      console.error("Failed to fetch sync log data", err);
      setError("Failed to load data. Please try again later.");
    } finally {
      setLoading(false);
    }
  };


  // useEffect(() => {
  //   const API_URL = "https://inventorybackend-m1z8.onrender.com/api/v1/cutting-list/get-patterns";
  //   const fetchPatterns = async () => {
  //     setLoading(true);
  //     try {
  //       const response = await axios.get(API_URL);
  //       setPatterns(response.data.data || []);

  //     } catch (err) {
  //       setError(err.response?.data?.message || 'Failed to fetch patterns');
  //     } finally {
  //       setLoading(false);
  //     }
  //   };

  //   fetchPatterns();
  // }, []);

  useEffect(() => {
    fetchSyncLogData();
  }, []);



  useEffect(() => {
    const API_URL = "https://inventorybackend-m1z8.onrender.com/api/v1/colors/get-colors";
    const fetchColors = async () => {
      setcLoading(true);
      try {
        const response = await axios.get(API_URL);
        setColors(response.data.data || []);

      } catch (err) {
        setError(err.response?.data?.message || 'Failed to fetch colors');
      } finally {
        setcLoading(false);
      }
    };

    fetchColors();
  }, []);
  useEffect(() => {

    const fetchCoordsDataFromGoogleSheet = async () => {
      setLoading(true)
      try {
        const sheetId = "1SIP3Glxo5vkL0Jvx9ulj0p6xZoOh0ruzRtIqzldmb8E";
        const apiKey = "AIzaSyAGjWAyG29vKBgiYVSXCn08cu5ym6FwiQs";
        const range = "Coords data!A1:C";
        const url = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/${range}?key=${apiKey}`;
        const response = await axios.get(url);

        const coords = response.data.values;
        const mapping = {};
        coords.slice(1).forEach(row => {
          const coord = row[0];
          for (let i = 0; i < row.length; i++) {
            if (row[i]) {
              mapping[row[i]] = coord;
            }
          }
        })
        setCoordsData(mapping);

      } catch (error) {
        console.log("Failed to fetch pattern and mrp data from google sheet error :: ", error);
        setError(`Failed to fetch coords data error :: ${error?.message}`)
      }
      finally {
        setError(null);
        setLoading(false);
      }
    }
    fetchCoordsDataFromGoogleSheet();
  }, [])



  useEffect(() => {
    fetchSyncLogData();
  }, []);



  return (
    <PicklistRecordContext.Provider
      value={{ loading, syncLogData, error, fetchSyncLogData, patterns, colors, colorLoding, coordsData }}
    >
      {children}
    </PicklistRecordContext.Provider>
  );
};

// Custom hook for using the context
const useGlobalContext = () => {
  return useContext(PicklistRecordContext);
};

export { useGlobalContext, PicklistRecordContextProvider };
