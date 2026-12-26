CREATE EXTENSION IF NOT EXISTS "unaccent";
CREATE EXTENSION IF NOT EXISTS "vector";
CREATE OR REPLACE FUNCTION public.attachments_tsvector_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  readable text := left(new.text_content, 1000000);
BEGIN
  new.tsv := coalesce(to_tsvector('tessera_search', f_unaccent(readable)), '');
  RETURN new;
END
$function$
;
CREATE OR REPLACE FUNCTION public.f_unaccent(text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE STRICT
AS $function$ SELECT unaccent('unaccent'::regdictionary, $1) $function$
;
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
CREATE OR REPLACE FUNCTION public.jsonb_set_many(target jsonb, patches jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
AS $function$
      SELECT CASE WHEN jsonb_typeof(patches) = 'object' THEN
          (coalesce(target, '{}'::jsonb) - ARRAY(SELECT jsonb_object_keys(patches)))
          || coalesce(
               (SELECT jsonb_object_agg(key, value) FROM jsonb_each(patches)
                WHERE value <> 'null'::jsonb),
               '{}'::jsonb)
        ELSE coalesce(target, '{}'::jsonb)
      END
    $function$
;
CREATE OR REPLACE FUNCTION public.pages_tsvector_trigger()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE
  heading tsvector := coalesce(to_tsvector('tessera_search', f_unaccent(new.title)), '');
  content tsvector := coalesce(to_tsvector('tessera_search', f_unaccent(left(new.text_content, 1000000))), '');
BEGIN
  new.tsv := setweight(heading, 'A') || setweight(content, 'B');
  RETURN new;
END
$function$
;
CREATE TEXT SEARCH CONFIGURATION tessera_search ( COPY = russian );
