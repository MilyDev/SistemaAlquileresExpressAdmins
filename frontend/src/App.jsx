import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Login from "./pages/Login";
import Stats from "./pages/Stats";
import Holders from "./pages/Holders";
import Products from "./pages/Products";
import Rentals from "./pages/Rentals";
import Trucks from "./pages/Trucks";
import { getSession, logout } from "./services/auth";

function App() {
  const [user, setUser] = useState(getSession);
  const [section, setSection] = useState("stats");

  if (!user) return <Login onLogin={setUser} />;

  const handleLogout = () => {
    logout();
    setUser(null);
  };

  const pages = {
    stats: <Stats />,
    holders: <Holders />,
    products: <Products />,
    rentals: <Rentals />,
    trucks: <Trucks />,
  };

  return (
    <div className="layout">
      <Sidebar section={section} onChange={setSection} onLogout={handleLogout} />
      <main className="content">
        {pages[section] ?? <p className="soon">Próximamente</p>}
      </main>
    </div>
  );
}

export default App;
