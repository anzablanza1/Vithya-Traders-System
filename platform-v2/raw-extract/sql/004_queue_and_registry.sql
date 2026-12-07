-- RX-034 · 2026-12-07 · work queue + read-only endpoint registry (33 reads from docs.vasyerp.com/llms.txt)
create table if not exists raw.api_docs (url text primary key, title text, http_status int, content text compression lz4, fetched_at timestamptz not null default now());

create table if not exists raw.queue (
  id           bigint generated always as identity primary key,
  stage        text not null,                 -- 'stage1a', 'stage1b', ...
  endpoint     text not null references raw.endpoints(endpoint),
  method       text not null check (method in ('GET','POST')),
  path         text not null,                 -- concrete path, e.g. /api/v1/customer/123
  query        jsonb not null default '{}'::jsonb,
  body         jsonb,                         -- POST JSON body (null for GET)
  note         text,
  status       text not null default 'pending' check (status in ('pending','done','error','skipped')),
  attempts     int not null default 0,
  last_http    int,
  response_id  bigint,
  created_at   timestamptz not null default now(),
  done_at      timestamptz
);
create index if not exists queue_stage_idx on raw.queue (stage, status, id);

-- Registry: path_pattern is a regex; a queued path must match the pattern of its endpoint.
alter table raw.endpoints add column if not exists path_pattern text;

insert into raw.endpoints (endpoint, method, path, path_pattern, param_style, source_ref, enabled, notes) values
 ('branch','GET','/api/v1/branch','^/api/v1/branch$','query','branch-list-37946546e0; V1 VasyApiPull.discoverBranches',true,null),
 ('brand','GET','/api/v1/brand','^/api/v1/brand$','query','brand-list-37946547e0',true,null),
 ('subbrand','GET','/api/v1/subbrand','^/api/v1/subbrand$','query','subbrand-list-37946548e0',true,'brandId required'),
 ('category','GET','/api/v1/category','^/api/v1/category$','query','category-list-37946549e0',true,'limit, offset'),
 ('subcategory','GET','/api/v1/subcategory','^/api/v1/subcategory$','query','subcategory-list-37946550e0',true,'categoryId required'),
 ('department','GET','/api/v1/department','^/api/v1/department$','query','department-list-37946556e0',true,null),
 ('customers','GET','/api/v1/customers','^/api/v1/customers$','query','get-all-customer-list-37946551e0; V1 customer master.js',true,'offset, limit, branch_id; known first-600 paging bug'),
 ('contact_by_id','GET','/api/v1/customer/{contactId}','^/api/v1/customer/[0-9]+$','query','get-contact-by-id-37946552e0',true,'branch_id'),
 ('contact_by_mobile','GET','/api/v1/customer/0','^/api/v1/customer/0$','query','get-contact-by-mobile-no-37946553e0',true,'branch_id, contact_no'),
 ('suppliers','GET','/api/v1/contact/suppliers','^/api/v1/contact/suppliers$','query','all-supplier-contact-list-37946555e0',true,'limit, offset, branchId'),
 ('transporters','GET','/api/v1/contact/transport','^/api/v1/contact/transport$','query','all-transporter-contact-list-40078584e0',true,'limit, offset, branchId'),
 ('additional_charges','GET','/api/v1/master/additional-charges','^/api/v1/master/additional-charges$','query','get-additional-charge-list-37946562e0',true,'branch_id'),
 ('country','GET','/api/v1/master/location/country','^/api/v1/master/location/country$','query','get-country-list-37946558e0',true,null),
 ('state','GET','/api/v1/master/location/state','^/api/v1/master/location/state$','query','get-state-list-37946559e0',true,'countryCode'),
 ('city','GET','/api/v1/master/location/city','^/api/v1/master/location/city$','query','get-city-list-37946560e0',true,'stateCode'),
 ('tax','GET','/api/v1/master/tax','^/api/v1/master/tax$','query','get-tax-list-37946561e0; V1 vpTestConnection',true,null),
 ('product_by_id','GET','/api/v1/product/{productId}','^/api/v1/product/[0-9]+$','query','get-product-by-id-37946564e0',true,null),
 ('product_details','GET','/api/v1/product/details','^/api/v1/product/details$','query','product-details-with-inventory-by-product-id-37946566e0; V1 cost pull.js',true,'productIds (max 10 in V1), branchId'),
 ('products_inventory','GET','/api/v1/product/products-inventory','^/api/v1/product/products-inventory$','query','products-with-inventory-list-37946565e0; V1 VasyApiPull/livestock',true,'branchId, limit, offset, fromDate, toDate'),
 ('variant_details','GET','/api/v1/product/variant-details/{variantId}','^/api/v1/product/variant-details/[0-9]+$','query','variant-details-by-variant-id-37946568e0',true,'branch_id'),
 ('productlist','GET','/api/v1/productlist','^/api/v1/productlist$','query','product-variant-list-id-name-37946567e0',true,'offset, limit'),
 ('products','GET','/api/v1/products','^/api/v1/products$','query','get-product-list-37946563e0',true,'limit, offset'),
 ('recipe','GET','/api/v1/recipe','^/api/v1/recipe$','query','get-all-recipe-37946569e0',true,'branchId'),
 ('users','GET','/api/v1/user','^/api/v1/user$','query','created-by-37946570e0',true,null),
 ('consumption_production','POST','/api/v1/report/consumption-production-report','^/api/v1/report/consumption-production-report$','json_body','consumption-production-report-37946575e0',true,'dateFrom, dateTo, branchList, moduleName[bom,mc], limit<=500, offset'),
 ('purchase_item_register','POST','/api/v1/report/purchase-item-register','^/api/v1/report/purchase-item-register$','json_body','purchase-item-register-report-37946572e0; V1 purchase register.js',true,'dateFrom, dateTo, branchList, limit, offset; list key items'),
 ('sales_item_register','POST','/api/v1/report/sales-item-register/invoice','^/api/v1/report/sales-item-register/invoice$','json_body','get-sales-item-register-data-37946571e0; V1 Salesitems.js/salesapibackfill.js',true,'branch_list, from_date, to_date, limit<=500, offset; list key salesItemRegisterData'),
 ('stock_summary','POST','/api/v1/report/stock-summary','^/api/v1/report/stock-summary$','json_body','stock-summary-report-37946573e0',true,'branchList, fromDate, toDate, limit<=500, offset'),
 ('stock_transfer_register','POST','/api/v1/report/stock-transfer-item-register','^/api/v1/report/stock-transfer-item-register$','json_body','stock-transfer-item-register-report-37946574e0',true,'branchId, fromDate, toDate, limit<=500, offset'),
 ('sales_by_id','GET','/api/v1/sales/{salesId}','^/api/v1/sales/[0-9]+$','query','get-sales-data-by-id-37946577e0; V1 receipts link.js',true,'branch_id; includes receipt[]'),
 ('sales_list','POST','/api/v1/sales/get-all-sales-orders','^/api/v1/sales/get-all-sales-orders$','json_body','get-all-sales-data-37946576e0; V1 SalesInvoiceSync.js',true,'branch_list, from_date, to_date, limit<=100, offset; from_date filters on change date (V1 finding)'),
 ('order_status','GET','/api/v1/sales/order-status/{salesId}','^/api/v1/sales/order-status/[0-9]+$','query','order-status-37946579e0',true,'branch_id; for API-created orders'),
 ('shipping_details','GET','/api/v1/sales/shipping-details/{salesId}','^/api/v1/sales/shipping-details/[0-9]+$','query','shipping-details-37946580e0',true,'branch_id')
on conflict (endpoint) do nothing;

-- Deliberately NOT registered (write or external-verify): Create Contact, Verify GST, Update Due Date,
-- Update Order Status (x2), Order Create, Update Payment Status, Update Shipping Detail.
