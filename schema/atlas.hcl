locals {
  database = urlqueryset(urlqueryset(getenv("DATABASE_URL"), "search_path", "public"), "sslmode", "prefer")
}

env "tessera" {
  url = local.database
  dev = urlsetpath(local.database, "atlas_dev")
  src = "file:///schema/schema.hcl"
  exclude = [
    "base_properties.idx_base_properties_page_alive",
    "base_rows.idx_base_rows_page_alive",
    "pages.idx_pages_is_base",
    "pages.idx_pages_space_parent_position",
  ]
}
