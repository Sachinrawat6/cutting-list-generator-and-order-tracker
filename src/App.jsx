import React from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import PicklistScanner from './pages/PicklistScanner';
import SkuScanner from './pages/SkuScanner';
import Navbar from './components/Navbar';
import Home from './pages/Home';
import Orders from './pages/Orders';
import SyncLog from './pages/SyncLog';
import { PicklistRecordContextProvider } from './context/PicklistRecordContext';
import SyncIdRecords from './components/SyncIdRecords';
import UpdateStatus from './pages/UpdateStatus';
import UploadPatterns from './pages/UploadPatterns';
import Patterns from './pages/Patterns';
import Tag from './pages/Tag';
import Inventory from './pages/Inventory';
import SecondAttempt from './pages/SecondAttempt';
import AlterLog from './pages/AlterLog';
import EmergencyCuttingList from './pages/EmergencyCuttingList';
import OrderStatusTracker from './pages/OrderStatusTracker';
import QrWithUrl from './pages/QrWithUrl';
import ViewQrData from './pages/QrCodeView';

const App = () => {
  return (
    <Router>
      <div className="min-h-screen ">
        <Navbar />
        <main className="w-full mx-auto p-4">
          <PicklistRecordContextProvider>
            <Routes>
              <Route path="/picklist" element={<PicklistScanner />} />
              <Route path="/sku" element={<SkuScanner />} />
              <Route path="/" element={<Home />} />
              <Route path="/tag/:sync_id" element={<Tag />} />
              <Route path="/orders" element={<Orders />} />
              <Route path="/sync-log" element={<SyncLog />} />
              <Route
                path="/sync-records/:sync_id/:picklist_id/:source"
                element={<SyncIdRecords />}
              />
              <Route path="/update-status" element={<UpdateStatus />} />
              <Route path="/upload-pattern" element={<UploadPatterns />} />
              <Route path="/patterns" element={<Patterns />} />
              <Route path="/file" element={<Inventory />} />
              <Route path="/alteration" element={<AlterLog />} />
              <Route path="/second_attempt" element={<SecondAttempt />} />
              <Route path="/quick_cutting" element={<EmergencyCuttingList />} />
              <Route path="/track" element={<OrderStatusTracker />} />
              <Route path="/scan-qr" element={<QrWithUrl />} />
              <Route path="/download-qr-with-url" element={<ViewQrData />} />
            </Routes>
          </PicklistRecordContextProvider>
        </main>
      </div>
    </Router>
  );
};

export default App;
