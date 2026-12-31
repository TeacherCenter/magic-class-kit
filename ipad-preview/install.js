if (window.isSecureContext && navigator.serviceWorker) {
  navigator.serviceWorker.register("./sw.js").catch((error) => {
    console.warn("The editor can still run online; offline setup failed.", error);
  });
}
