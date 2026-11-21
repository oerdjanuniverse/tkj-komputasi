import { Routes, Route } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import Login from "@/pages/Login";
import Workspace from "@/pages/Workspace";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/app/*" element={<Workspace />} />
        <Route path="*" element={<Login />} />
      </Routes>
      <Toaster richColors />
    </>
  );
}
