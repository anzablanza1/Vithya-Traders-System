-- Live definition at drop time (2026-12-07). Depends on table vt_product_source_staging (also dropped).
CREATE OR REPLACE VIEW public.vt_product_staging_code_comparison AS
 WITH grouped AS (
         SELECT upper(btrim(vt_product_source_staging.item_code)) AS normalized_item_code,
            vt_product_source_staging.source_kind,
            (count(*))::integer AS row_count,
            (count(DISTINCT vt_product_source_staging.source_product_id))::integer AS distinct_source_ids,
            string_agg(DISTINCT vt_product_source_staging.source_product_id, ', '::text ORDER BY vt_product_source_staging.source_product_id) AS source_product_ids,
            string_agg(DISTINCT NULLIF(vt_product_source_staging.branch_id, ''::text), ', '::text ORDER BY NULLIF(vt_product_source_staging.branch_id, ''::text)) AS branches
           FROM vt_product_source_staging
          WHERE (NULLIF(btrim(vt_product_source_staging.item_code), ''::text) IS NOT NULL)
          GROUP BY (upper(btrim(vt_product_source_staging.item_code))), vt_product_source_staging.source_kind
        )
 SELECT normalized_item_code,
    COALESCE(max(row_count) FILTER (WHERE (source_kind = 'VASY_OCT09_CSV'::text)), 0) AS oct09_rows,
    COALESCE(max(distinct_source_ids) FILTER (WHERE (source_kind = 'VASY_OCT09_CSV'::text)), 0) AS oct09_distinct_ids,
    max(source_product_ids) FILTER (WHERE (source_kind = 'VASY_OCT09_CSV'::text)) AS oct09_ids,
    COALESCE(max(row_count) FILTER (WHERE (source_kind = 'VASY_ALL_PRODUCTS_XLSX'::text)), 0) AS all_products_rows,
    max(source_product_ids) FILTER (WHERE (source_kind = 'VASY_ALL_PRODUCTS_XLSX'::text)) AS all_products_ids,
    COALESCE(max(row_count) FILTER (WHERE (source_kind = 'HOSTINGER_FTP_EXISTING'::text)), 0) AS hostinger_rows,
    max(source_product_ids) FILTER (WHERE (source_kind = 'HOSTINGER_FTP_EXISTING'::text)) AS hostinger_ids,
    max(branches) FILTER (WHERE (source_kind = 'VASY_OCT09_CSV'::text)) AS oct09_branches,
    max(branches) FILTER (WHERE (source_kind = 'HOSTINGER_FTP_EXISTING'::text)) AS hostinger_branches
   FROM grouped
  GROUP BY normalized_item_code;
