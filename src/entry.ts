/** Select the QA lab before booting the normal game. The DEV branch is
 * eliminated in release builds; the query string is not an authorization gate. */
if (import.meta.env.DEV && new URLSearchParams(location.search).get('debug') === '1') {
  void import('./debug/BrowserToolkit.ts').then(module => module.mountBrowserToolkit());
} else {
  void import('./main.ts').then(() => {
    if (import.meta.env.DEV) {
      void import('./debug/DebugLauncher.ts').then(module => module.installDebugLauncher());
    }
  });
}
