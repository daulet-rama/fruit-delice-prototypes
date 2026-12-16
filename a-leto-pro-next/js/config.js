/* Fruit Delice — «Лето хрустит»: site configuration (PAGES track).
   Kit rule 6: together with CONFIG at the top of js/main.js (book constants, light, sun) this is the single CONFIG.

   BUY LINKS. Put the real card or storefront URLs here (with UTM tags).
   - `url` is the brand storefront; `perFlavour.<id>` is the card of that flavour and wins on a flavour page.
   - An empty string renders a muted, non-focusable entry (no link, no arrow). A real URL renders a link that opens in a
     new tab with rel="noopener". */
window.FD_CONFIG = {
  siteUrl: 'https://daulet-rama.github.io/fruit-delice-prototypes/a-leto/',

  buy: {
    kaspi: { label: 'Kaspi.kz',  url: '', perFlavour: { melon: '', watermelon: '', apricot: '', plum: '' } },
    ozon:  { label: 'Ozon',     url: '', perFlavour: { melon: '', watermelon: '', apricot: '', plum: '' } },
    b2b:   { label: 'Оптом и для магазинов', url: '' }
  },

  /* pages: 0 title, 1 melon, 2 watermelon, 3 apricot, 4 plum, 5 last page */
  flavors: ['melon', 'watermelon', 'apricot', 'plum'],

  /* deep links (only from the URL that was opened; the URL does not follow the pages): id and alias -> target for FDBook.jumpTo() */
  hashes: {
    melon: 'melon', dynya: 'melon',
    watermelon: 'watermelon', arbuz: 'watermelon',
    apricot: 'apricot', abrikos: 'apricot',
    plum: 'plum', sliva: 'plum',
    buy: 'buy', kupit: 'buy', vkusy: 'melon'
  },

  /* per-page browser surfaces in the static book (the pinned book sets theme-color in main.js render()) */
  walls: { paper: '#FFF6E0', melon: '#F2A622', watermelon: '#E3342C', apricot: '#F07423', plum: '#7B3279' },

  copy: {
    /* status region (screen readers only), by page index */
    status: ['', 'Дыня', 'Арбуз', 'Абрикос', 'Слива', 'Хочу все четыре'],
    pill: {
      default: 'Где купить',
      melon: 'Купить дыню', watermelon: 'Купить арбуз', apricot: 'Купить абрикос', plum: 'Купить сливу'
    },
    sheet: {
      default: 'Четыре вкуса, 50 г',
      melon: 'Дыня, 50 г', watermelon: 'Арбуз, 50 г', apricot: 'Абрикос, 50 г', plum: 'Слива, 50 г'
    },
    newTab: 'откроется в новой вкладке'
  }
};
