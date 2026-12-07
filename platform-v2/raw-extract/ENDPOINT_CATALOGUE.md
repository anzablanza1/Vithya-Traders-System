# Vasy API endpoint catalogue — Stage 1 sample results (2026-12-07)

Source: Neon `vt-raw-api`, table `raw.responses` (every reply stored byte-for-byte). Runner: Neon Function `vtextract` v0.3.2.
Sample size: limit 5 where the endpoint pages; transaction samples use **2 Nov 2026** (one business day); stock reports use FY26-27 to 6 Dec 2026.
Result: **all 33 read-only endpoints returned HTTP 200 with `status:true`**. 47 calls in total. 2 failed: the first token was rejected (403), and one consumption report timed out (504 after 60 s) but succeeded on retry. One reply was received but not stored because of a since-fixed bug (v0.3.1).

Branches: **21024 "Vithya Traders_Main branch"**, **31373 "Vithya Traders-cri"**.

| endpoint | call | branch | reply shape | totalCount | rows in sample | bytes | ms |
|---|---|---|---|---|---|---|---|
| additional_charges | GET /api/v1/master/additional-charges | 21024 | response[] | - | 51 | 9871 | 402 |
| additional_charges | GET /api/v1/master/additional-charges | 31373 | response[] | - | 51 | 9871 | 324 |
| branch | GET /api/v1/branch | all | response[] | - | 2 | 179 | 255 |
| brand | GET /api/v1/brand | all | response{items,totalCount} | 50 | 50 | 2054 | 596 |
| category | GET /api/v1/category | all | response{items,totalCount} | 389 | 389 | 19879 | 308 |
| city | GET /api/v1/master/location/city (stateCode 33 = Tamil Nadu) | all | response[] | - | 1210 | 119195 | 447 |
| consumption_production | POST /api/v1/report/consumption-production-report | 21024 | response{items,totalCount} | 3 | 3 | 1321 | 421 |
| consumption_production | POST /api/v1/report/consumption-production-report | 31373 | response{items,totalCount} | 0 | 0 | 114 | 333 |
| contact_by_id | GET /api/v1/customer/{contactId} | 21024 | response{contact fields incl. contactAddress} | - | 1 | 969 | 256 |
| contact_by_mobile | GET /api/v1/customer/0?contact_no= | 21024 | same as contact_by_id | - | 1 | 969 | 255 |
| country | GET /api/v1/master/location/country | all | response[] | - | 255 | 39988 | 369 |
| customers | GET /api/v1/customers | 21024 | response{totalCount,contactList} | 2141 | 5 | 3101 | 436 |
| customers | GET /api/v1/customers | 31373 | response{totalCount,contactList} | 108 | 5 | 3020 | 412 |
| department | GET /api/v1/department | all | response{items,totalCount} | 28 | 28 | 1920 | 243 |
| order_status | GET /api/v1/sales/order-status/{salesId} | 21024 | response{salesId,updatedAt,orderStatus,paymentStatus,deliveryStatus} | - | - | 188 | 242 |
| product_by_id | GET /api/v1/product/{productId} | all | response{product fields + productVariantDetails} | - | 1 | 904 | 294 |
| product_details | GET /api/v1/product/details (5 ids) | 21024 | response[] | - | 5 | 5483 | 9195 |
| productlist | GET /api/v1/productlist | all | response{items,totalCount} | 14143 | 5 | 880 | 24326 |
| products | GET /api/v1/products | all | response{totalCount,productList} | 14143 | 5 | 2585 | 1127 |
| products_inventory | GET /api/v1/product/products-inventory | 21024 | response{items,totalCount} | 14143 | 5 | 3199 | 986 |
| products_inventory | GET /api/v1/product/products-inventory | 31373 | response{items,totalCount} | 14143 | 5 | 3116 | 711 |
| purchase_item_register | POST /api/v1/report/purchase-item-register | 21024 | response{items,totalCount} | 18 | 5 | 5221 | 364 |
| purchase_item_register | POST /api/v1/report/purchase-item-register | 31373 | response{items,totalCount} | 0 | 0 | 107 | 365 |
| recipe | GET /api/v1/recipe | 21024 | response{items,totalCount} | 25 | 25 | 2515 | 3441 |
| recipe | GET /api/v1/recipe | 31373 | response{items,totalCount} | 0 | 0 | 91 | 276 |
| sales_by_id | GET /api/v1/sales/{salesId} | 21024 | response{sales,receipt,salesItems,creditApplied,additionalCharge} | - | 17 | 23015 | 513 |
| sales_item_register | POST /api/v1/report/sales-item-register/invoice | 21024 | response{totalCount,salesItemRegisterData} | 387 | 5 | 7387 | 348 |
| sales_item_register | POST /api/v1/report/sales-item-register/invoice | 31373 | response{totalCount,salesItemRegisterData} | 0 | 0 | 120 | 354 |
| sales_list | POST /api/v1/sales/get-all-sales-orders | 21024 | response{totalCount,salesDataListDTOList} | 135 | 5 | 1725 | 15015 |
| sales_list | POST /api/v1/sales/get-all-sales-orders | 31373 | response{totalCount,salesDataListDTOList} | 0 | 0 | 110 | 503 |
| shipping_details | GET /api/v1/sales/shipping-details/{salesId} | 21024 | response{weight,salesId,vehicleNo,...} | - | - | 226 | 263 |
| state | GET /api/v1/master/location/state?countryCode=IN | all | response[] | - | 45 | 3530 | 233 |
| stock_summary | POST /api/v1/report/stock-summary (FY26-27) | 21024 | response{items,totalCount} | 10815 | 5 | 1993 | 8272 |
| stock_summary | POST /api/v1/report/stock-summary (FY26-27) | 31373 | response{items,totalCount} | 426 | 5 | 1847 | 548 |
| stock_transfer_register | POST /api/v1/report/stock-transfer-item-register | 21024 | response{items,totalCount} | 3 | 3 | 1955 | 316 |
| stock_transfer_register | POST /api/v1/report/stock-transfer-item-register | 31373 | response{items,totalCount} | 3 | 3 | 1955 | 263 |
| subbrand | GET /api/v1/subbrand (1 brandId) | all | response{items,totalCount} | 0 | 0 | 94 | 242 |
| subcategory | GET /api/v1/subcategory (1 categoryId) | all | response{items,totalCount} | 0 | 0 | 96 | 246 |
| suppliers | GET /api/v1/contact/suppliers | 21024 | response{items,totalCount} | 748 | 5 | 415 | 306 |
| suppliers | GET /api/v1/contact/suppliers | 31373 | response{items,totalCount} | 748 | 5 | 415 | 282 |
| tax | GET /api/v1/master/tax | all | response[] | - | 8 | 463 | 385 |
| transporters | GET /api/v1/contact/transport | 21024 | response{items,totalCount} | 3 | 3 | 371 | 7500 |
| transporters | GET /api/v1/contact/transport | 31373 | response{items,totalCount} | 3 | 3 | 371 | 3516 |
| users | GET /api/v1/user | all | response{items,totalCount} | 12 | 12 | 584 | 237 |
| variant_details | GET /api/v1/product/variant-details/{variantId} | 21024 | response{variant fields incl. stockQuantity} | - | - | 351 | 445 |

## Observations (facts only; to verify in Stage 2)
- brand and category return the whole list even when `limit=5` is sent (paging ignored).
- suppliers, products, products_inventory, transporters, additional charges and stock transfers give the same totals for both branches, so these look like company-wide lists. customers, recipes, sales and purchases differ by branch.
- Vasy reports **2,141 customers** on the main branch plus 108 on CRI. The old Supabase `customer_master` held 1,784 (known first-600 paging bug).
- Products: **14,143** in products, productlist and products_inventory.
- The CRI branch had no sales or purchases on 2 Nov 2026 and has 426 stock-summary rows for FY26-27.
- Slow calls: productlist 24 s, sales_list 15 s, product_details 9 s, stock_summary 8 s, consumption report 504 timeout once (60 s).
- One invoice from `sales_by_id` is about 23 KB (sales + salesItems + receipt + additionalCharge), so the full invoice-detail pull is heavy (see D-RX-C).
- Storage: 47 replies = 284 KB of body text, stored in 224 KB (lz4 compression working).

## Page-size limits found in Stage 2 (not in Vasy's docs)
| endpoint | page size tried | Vasy answer | used |
|---|---|---|---|
| category | 500 | HTTP 200, `status:false` "Limit cannot be greater than 100" | 100 |
| productlist | 500 | HTTP 200, `status:false` "Limit cannot be greater than 100" | 100 |
| products | 200 | HTTP 400 " Issue in Request Headers for limit and offset " | 100 |
| products_inventory | 1000 | OK (V1 proven) | 1000 |
| stock_summary | 500 | OK (docs max 500) | 500 |
| suppliers | 100 | OK | 100 |
| customers | 50 | OK | 50 |
Note: a `status:false` reply comes with HTTP 200, so the engine treats `status:false` as an error, not as data.
