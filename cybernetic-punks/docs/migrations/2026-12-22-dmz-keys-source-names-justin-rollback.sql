UPDATE public.dmz_keys AS k
SET verified_source = v.new_text
FROM (VALUES
  ('06b93220-15a9-4dce-bfaf-1701fada4732', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('0a552c53-301a-4964-9036-1e0a47e73bb3', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('0b1372b2-f89a-4cd3-87db-e1c6ccc7b6d6', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('111248d8-5893-49ca-8392-74cdc7b30c70', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('15a87eba-75e5-4b26-a59f-d03f2a584648', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('18d603bd-b688-4d1d-b225-62abed7f5ac1', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('19c09116-4938-404d-99f2-d40239a9031b', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('221e3fe8-b840-42fb-b734-a17dd2b4b969', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('2241718e-fa0a-4ad0-9d77-a95654dab4b8', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('2d25e415-dee8-4be6-8f6f-24905ceb2f63', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('302149a6-d480-4b71-bf7b-89ab780e4bf3', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('374c68ff-3fe9-47d7-95a7-c017c75d9d18', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('3c02d84f-2264-42a1-8615-12c5d24e7fad', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('3ddcaa8d-d471-4c2b-8536-ce8e68f7b8f6', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('45b99ef4-d9d8-4f78-8390-d239e9ae57b4', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('4bc4cbab-15c9-4a60-9d39-d2c6ff0533af', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('56a471eb-33c2-42b6-9809-74a24d2b5b9b', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('5b611b81-6f36-41f3-9c0a-a6fdc9475cd9', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('647252d7-2d06-48ca-a6ac-41bbdbc217f5', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('6739c15f-84f6-4a1e-8fad-1a40f9d10dba', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('6793e758-cc7f-4197-b6c0-b2314173445c', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('68c11a48-dec0-4c2c-a2f7-b6b3ce57c5aa', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('72d864e2-3800-4483-88f7-bec6bc88f52b', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('7cbd04a3-a031-4eb4-99a9-f52f595f0fb9', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('881df4c2-9b9f-4e89-92a5-55517ab15bed', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('8a68e2c4-5cd6-48c3-aebb-a56924ca82dd', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('8e94cac2-4400-4456-9e45-7144c62d4b61', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('92f5f452-97bb-4270-8c59-49f5f26314b4', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('965abb20-b738-4057-9aab-113dfac1a6f8', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('ab188576-f05b-47c4-bc9c-33cddef4cba7', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('abda052c-5513-4ffa-98bb-14f5dcbd6fda', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('bf7f96e9-71a2-487c-a79b-0b077e68f13d', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('c13de88c-0023-4050-a7b4-f5d76345225d', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('c6858f5c-dab2-4166-896c-fd2aac9f54b4', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('d425297d-7464-4e3b-a2be-09bc2f30114a', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('dc0b09b8-ba67-470a-bd40-46f10d128791', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('e2a5d2a5-4ecb-4ce1-90f8-dd364190d7dc', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('e6468011-5358-4b62-b4fb-6cb5999464ef', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('e8e72294-f620-4809-bf88-74565f94bc75', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('ed24ad1b-669f-4d15-81ad-2959b4d27a4a', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('ee600fb0-a75f-4d9d-a56b-7302a7718190', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27'),
  ('f703571d-5fda-4dbe-acf9-3eaee251295e', '65488488e70ea9da27fff5aa1af5953f', '7649599195a2fab91079d679d9b70ea2', 'Observed in-game by the site operator, 2026-10-27')
) AS v(id, cur_md5, new_md5, new_text)
WHERE k.id::text = v.id
  AND k.game_slug = 'dmz'
  AND md5(k.verified_source) = v.cur_md5
  AND md5(k.verified_source) <> v.new_md5
RETURNING k.id, k.slug, k.game_slug, md5(k.verified_source) AS source_md5, k.updated_at;
