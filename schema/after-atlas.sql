CREATE OR REPLACE TRIGGER attachments_tsvector_update BEFORE INSERT OR UPDATE OF text_content ON public.attachments FOR EACH ROW EXECUTE FUNCTION attachments_tsvector_trigger();
CREATE OR REPLACE TRIGGER pages_tsvector_update BEFORE INSERT OR UPDATE ON public.pages FOR EACH ROW EXECUTE FUNCTION pages_tsvector_trigger();

CREATE OR REPLACE FUNCTION public.gen_uuid_v7()
 RETURNS uuid
 LANGUAGE plpgsql
AS $function$
DECLARE
  at numeric := extract(epoch FROM clock_timestamp()) * 1000;
  ms bigint := floor(at);
  fraction int := floor((at - ms) * 4096);
  raw bytea := uuid_send(gen_random_uuid());
BEGIN
  raw := overlay(raw PLACING substring(int8send(ms) FROM 3) FROM 1);
  raw := set_byte(raw, 6, 112 | (fraction >> 8));
  raw := set_byte(raw, 7, fraction & 255);
  RETURN encode(raw, 'hex')::uuid;
END
$function$
;

DROP TRIGGER IF EXISTS ai_chat_messages_tsvector_update ON public.ai_chat_messages;
DROP TRIGGER IF EXISTS templates_tsvector_update ON public.templates;
DROP FUNCTION IF EXISTS public.ai_chat_messages_tsvector_trigger();
DROP FUNCTION IF EXISTS public.templates_tsvector_trigger();
DROP FUNCTION IF EXISTS public.base_cell_array(jsonb, text);
DROP FUNCTION IF EXISTS public.base_cell_bool(jsonb, text);
DROP FUNCTION IF EXISTS public.base_cell_numeric(jsonb, text);
DROP FUNCTION IF EXISTS public.base_cell_text(jsonb, text);
DROP FUNCTION IF EXISTS public.base_cell_timestamptz(jsonb, text);

DO $$
BEGIN
    DROP EXTENSION IF EXISTS pg_trgm;
EXCEPTION
    WHEN insufficient_privilege OR dependent_objects_still_exist THEN
        RAISE NOTICE 'pg_trgm is left in place: %', SQLERRM;
END $$;

CREATE INDEX IF NOT EXISTS idx_base_properties_page_alive ON public.base_properties USING btree (page_id, "position" COLLATE "C", id) WHERE (deleted_at IS NULL);
CREATE INDEX IF NOT EXISTS idx_base_rows_page_alive ON public.base_rows USING btree (page_id, "position" COLLATE "C", id) WHERE (deleted_at IS NULL);
CREATE INDEX IF NOT EXISTS idx_pages_is_base ON public.pages USING btree (space_id, "position" COLLATE "C") WHERE ((is_base = true) AND (deleted_at IS NULL));
CREATE INDEX IF NOT EXISTS idx_pages_space_parent_position ON public.pages USING btree (space_id, parent_page_id, "position" COLLATE "C") WHERE (deleted_at IS NULL);

DO $$
DECLARE
    target text;
BEGIN
    FOREACH target IN ARRAY ARRAY['pages', 'base_rows', 'base_properties', 'base_views']
    LOOP
        IF (
            SELECT co.collname
            FROM pg_attribute a
            JOIN pg_class c ON c.oid = a.attrelid
            JOIN pg_namespace n ON n.oid = c.relnamespace
            LEFT JOIN pg_collation co ON co.oid = a.attcollation
            WHERE n.nspname = 'public' AND c.relname = target AND a.attname = 'position'
        ) IS DISTINCT FROM 'C' THEN
            EXECUTE format(
                'ALTER TABLE public.%I ALTER COLUMN "position" TYPE character varying COLLATE "C"',
                target
            );
        END IF;
    END LOOP;
END $$;
