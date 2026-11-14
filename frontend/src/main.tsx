
  import { createRoot } from "react-dom/client";
import App from "./app/App.tsx";
import "./styles/index.css";

// Force LTR globally across the entire web application
if (typeof document !== 'undefined') {
  document.documentElement.setAttribute('dir', 'ltr');
  document.documentElement.setAttribute('lang', 'en');
  document.documentElement.style.direction = 'ltr';
  if (document.body) {
    document.body.setAttribute('dir', 'ltr');
    document.body.style.direction = 'ltr';
  }
}

createRoot(document.getElementById("root")!).render(<App />);
  