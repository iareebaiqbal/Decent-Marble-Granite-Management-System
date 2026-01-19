import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Login from './Login';
import Dashboard from './Dashboard';
import Inventory from './Inventory'; // <--- NEW IMPORT
import Sidebar from './components/Sidebar';
import AddProduct from './AddProduct';
import Customers from './Customers';
import Invoices from './Invoices';
import Analytics from './Analytics';
import AddClient from './AddClient';
const Layout = ({ children }) => {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar />
      <div className="flex-1 ml-64">
        {children}
      </div>
    </div>
  );
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        
        <Route path="/dashboard" element={
          <Layout>
            <Dashboard />
          </Layout>
        } />
        <Route path="/invoices" element={
  <Layout>
    <Invoices />
  </Layout>
} />
{/* Protected Route: Reports/Analytics */}
<Route path="/analytics" element={
  <Layout>
    <Analytics />
  </Layout>
} />
<Route path="/add-client" element={
  <Layout>
    <AddClient />
  </Layout>
} />

        {/* Protected Route: Add Product */}
        <Route path="/add-product" element={
  <Layout>
    <AddProduct />
  </Layout>
} />
       <Route path="/customers" element={
  <Layout>
    <Customers />
  </Layout>
} />
        <Route path="/inventory" element={
          <Layout>
            <Inventory />
          </Layout>
        } />

      </Routes>
    </BrowserRouter>
  );
}

export default App;