export default {
  worker: {
    name: 'hello-blood',
    compatibilityDate: '2026-06-01',
    domains: ['hello-blood.hashnbash.com'],
    workersDev: false,
    previewUrls: false,
    assets: {
      htmlHandling: 'drop-trailing-slash',
      notFoundHandling: '404-page',
    },
  },
}
