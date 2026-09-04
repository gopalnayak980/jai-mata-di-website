/**
 * JAI MATA DI BUILDING MATERIAL SUPPLIER
 * Structured Business & Product Data — Phase 1 Foundation
 */

const JMD_DATA = {
  company: {
    name: "Jai Mata Di Building Material Supplier",
    hindiName: "जय माता दी बिल्डिंग मटेरियल सप्लायर",
    tagline: "Etta, Balu, Gitti — Seedha Bhatte & Crusher Se Aapke Site Tak",
    founder: "Rajesh Kumar",
    foundedYear: 2000,
    experienceYears: 25,
    phones: [
      { number: "+918292624319", display: "8292624319", isPrimary: true, isWhatsApp: true },
      { number: "+918540933050", display: "8540933050", isPrimary: false, isWhatsApp: false },
      { number: "+917050571458", display: "7050571458", isPrimary: false, isWhatsApp: true }
    ],
    whatsapp: "918292624319",
    address: {
      street: "Rasoiya Dhamna",
      landmark: "Near GT Road",
      locality: "Barhi",
      district: "Hazaribagh",
      state: "Jharkhand",
      pincode: "825405",
      country: "IN",
      geo: {
        latitude: 24.315887,
        longitude: 85.400868
      },
      mapUrl: "https://www.google.com/maps/search/?api=1&query=24.315887,85.400868"
    },
    serviceAreas: [
      { name: "Barhi", nameHi: "बरही", distance: "Local / Immediate Delivery" },
      { name: "Hazaribagh", nameHi: "हज़ारीबाग", distance: "Direct Site Supply" },
      { name: "Chatra", nameHi: "चतरा", distance: "Direct Site Supply" },
      { name: "Tilaiya", nameHi: "तिलैया / कोडरमा", distance: "Direct Site Supply" },
      { name: "Chouparan", nameHi: "चौपारण", distance: "Direct Site Supply" }
    ]
  },

  products: [
    {
      id: "etta",
      name: "Etta",
      nameHi: "ईंट (लाल ईंट)",
      category: "Bricks",
      shortDesc: "Alag-alag bhatton ke branded Etta available — jaisi quality chahiye, waisa option milega.",
      detailedDesc: "Makan, boundary wall, commercial building aur foundation ke liye 1st class standard clay bricks. Direct bhatte se dispatch.",
      image: "assets/images/products/etta.jpg",
      alt: "Red clay bricks at Jai Mata Di bhatta stack",
      unitOptions: ["1,000 Pcs", "2,000 Pcs (Tractor)", "3,000 Pcs", "5,000+ Pcs (Truck)"],
      inStock: true,
      galleryKey: "etta"
    },
    {
      id: "gitti",
      name: "Gitti",
      nameHi: "गिट्टी (Stone Chips)",
      category: "Aggregates",
      shortDesc: "Alag-alag size ki gitti — RCC, sadak aur foundation ke kaam ke liye.",
      detailedDesc: "High compressive strength crusher stone chips available in 10mm, 20mm, 40mm sizes. Suitable for concrete casting, columns, slab roofing and roads.",
      image: "assets/images/products/gitti.jpg",
      alt: "Black stone chips gitti aggregate pile",
      unitOptions: ["100 CFT (Tractor)", "200 CFT (Tipper)", "400+ CFT (Truck)", "Per Ton"],
      inStock: true,
      galleryKey: "gitti"
    },
    {
      id: "balu",
      name: "Balu",
      nameHi: "बालू (River Sand)",
      category: "Sand",
      shortDesc: "Chhani hui, construction-grade balu — plastering aur masonry ke liye.",
      detailedDesc: "Clean river sand free from silt and clay. Ideal for mortar, brick laying, plastering, and high-strength concrete mix.",
      image: "assets/images/products/balu.jpg",
      alt: "Clean river sand balu pile for construction",
      unitOptions: ["100 CFT (Tractor)", "200 CFT (Tipper)", "400+ CFT (Truck)"],
      inStock: true,
      galleryKey: "balu"
    }
  ],

  galleryPhotos: [
    {
      id: "gal-1",
      src: "assets/images/gallery/gallery-1.jpg",
      alt: "Jai Mata Di construction site loading & delivery in Barhi",
      caption: "Material dispatch at customer site"
    },
    {
      id: "gal-2",
      src: "assets/images/gallery/gallery-2.jpg",
      alt: "Heavy tipper truck unloading building material",
      caption: "Direct site delivery vehicle"
    },
    {
      id: "gal-3",
      src: "assets/images/gallery/gallery-3.jpg",
      alt: "Material stockyard and bulk supply overview",
      caption: "Ready stock at supply yard"
    },
    {
      id: "gal-4",
      src: "assets/images/gallery/gallery-4.jpg",
      alt: "Brick stack inspection at supplier depot",
      caption: "Quality inspected brick stacks"
    }
  ]
};

// Global export for browser & node environments
if (typeof window !== 'undefined') {
  window.JMD_DATA = JMD_DATA;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = JMD_DATA;
}
