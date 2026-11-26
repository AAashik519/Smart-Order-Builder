
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

const enableMocking = async () => {
  const shouldEnableMockApi =
    import.meta.env.DEV ||
    import.meta.env.VITE_ENABLE_MOCK_API === "true";

  if (shouldEnableMockApi) {
    const { worker } = await import("./mocks/browser");

    await worker.start();
  }
};

enableMocking()
  .then(() => {
    ReactDOM.createRoot(document.getElementById("root")!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>,
    );
  })
  .catch((error) => {
    console.error("Application initialization failed:", error);
  });
