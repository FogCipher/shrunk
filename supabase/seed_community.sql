-- =============================================================================
-- Shrunk – Community Seed Data
-- =============================================================================
-- Run this in the Supabase SQL Editor AFTER creating the shrunkapp@gmail.com
-- user account (sign up via the app or Supabase Auth dashboard).
--
-- This script looks up that user's ID and uses it for all posts and comments.
-- =============================================================================

DO $$
DECLARE
  v_author_id UUID;
BEGIN

  -- Look up the user ID for shrunkapp@gmail.com
  SELECT id INTO v_author_id FROM auth.users WHERE email = 'shrunkapp@gmail.com' LIMIT 1;

  IF v_author_id IS NULL THEN
    RAISE EXCEPTION 'User shrunkapp@gmail.com not found. Create the account first.';
  END IF;

  -- Ensure a profile exists
  INSERT INTO profiles (id, username, display_name)
  VALUES (v_author_id, 'shrunkapp', 'Shrunk Team')
  ON CONFLICT (id) DO UPDATE SET
    username = COALESCE(profiles.username, 'shrunkapp'),
    display_name = COALESCE(profiles.display_name, 'Shrunk Team');

  -- =========================================================================
  -- COMMUNITY POSTS (10 posts across all categories)
  -- =========================================================================

  -- Clear previous seed posts (safe to re-run)
  DELETE FROM comments WHERE post_id IN (
      'b0000001-0000-0000-0000-000000000001',
      'b0000001-0000-0000-0000-000000000002',
      'b0000001-0000-0000-0000-000000000003',
      'b0000001-0000-0000-0000-000000000004',
      'b0000001-0000-0000-0000-000000000005',
      'b0000001-0000-0000-0000-000000000006',
      'b0000001-0000-0000-0000-000000000007',
      'b0000001-0000-0000-0000-000000000008',
      'b0000001-0000-0000-0000-000000000009',
      'b0000001-0000-0000-0000-000000000010'
  );

  DELETE FROM community_posts WHERE id IN (
    'b0000001-0000-0000-0000-000000000001',
    'b0000001-0000-0000-0000-000000000002',
    'b0000001-0000-0000-0000-000000000003',
    'b0000001-0000-0000-0000-000000000004',
    'b0000001-0000-0000-0000-000000000005',
    'b0000001-0000-0000-0000-000000000006',
    'b0000001-0000-0000-0000-000000000007',
    'b0000001-0000-0000-0000-000000000008',
    'b0000001-0000-0000-0000-000000000009',
    'b0000001-0000-0000-0000-000000000010'
  );

  -- 1. General — welcome thread
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000001', v_author_id,
   'Welcome to Shrunk! Introduce yourself here.',
   'Hey everyone! This is the official community space for Shrunk. Tell us where you''re from and what product shrinkflation annoys you the most. We''re building this together — your reports and tips help everyone shop smarter.',
   'general', 24, 4, NOW() - INTERVAL '14 days');

  -- 2. Tip — shopping strategy
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000002', v_author_id,
   'Pro tip: Always check the unit price, not the sticker price',
   'Most grocery stores show a per-ounce or per-unit price on the shelf label in small print. This is the only honest number. A bag of chips might look the same price as last month, but if they went from 10oz to 9oz, the unit price tells the real story. Train yourself to read that number first.',
   'tip', 42, 3, NOW() - INTERVAL '12 days');

  -- 3. Rant — Gatorade
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000003', v_author_id,
   'Gatorade going from 32oz to 28oz is criminal',
   'I''ve been buying Gatorade after runs for years. Same bottle shape, same price, but now 4oz less. That''s 12.5% gone. They didn''t even change the bottle design — it just has more air at the top. This is the kind of sneaky stuff that made me start using this app.',
   'rant', 67, 3, NOW() - INTERVAL '10 days');

  -- 4. Question — cereal
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000004', v_author_id,
   'Has anyone else noticed cereal boxes getting thinner?',
   'I swear my Cheerios box is narrower than it used to be. The front looks the same size but it''s like they squeezed it from the sides. Same height, same face, less depth. Am I crazy or is this a known tactic?',
   'question', 31, 2, NOW() - INTERVAL '9 days');

  -- 5. Tip — photography
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000005', v_author_id,
   'How to document shrinkflation like a pro',
   'When you spot shrinkflation, take these photos: 1) The front of the package showing the brand and product. 2) The net weight or count label. 3) The shelf price tag showing unit price. 4) If you have an old package at home, put them side by side. These make your reports way more credible.',
   'tip', 38, 2, NOW() - INTERVAL '8 days');

  -- 6. Rant — toilet paper
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000006', v_author_id,
   'Charmin went from 352 sheets to 244 sheets. Over 30% GONE.',
   'This one makes me furious. They keep inventing new size names — Mega Roll, Super Mega Roll, Ultra Mega — just to confuse everyone. Meanwhile the actual sheet count keeps dropping. 352 to 264 to 244. That''s a 30% reduction. The worst offender in our database and it''s not even close.',
   'rant', 89, 2, NOW() - INTERVAL '7 days');

  -- 7. General — app feedback
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000007', v_author_id,
   'What features do you want to see next?',
   'We''re always working on making Shrunk better. What would help you the most? Some ideas we''re considering: price alerts when a watched product shrinks, store-level price comparisons, a browser extension for online shopping. Drop your ideas below!',
   'general', 19, 2, NOW() - INTERVAL '5 days');

  -- 8. Question — international
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000008', v_author_id,
   'Is shrinkflation worse in the US or Europe?',
   'I recently moved from the UK to the US and I feel like shrinkflation is more aggressive here, but maybe I just notice it more because the brands are different. Cadbury bars went from 200g to 180g in the UK. What''s happening in other countries?',
   'question', 27, 0, NOW() - INTERVAL '4 days');

  -- 9. Tip — store brands
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000009', v_author_id,
   'Store brands shrink less often — here''s why',
   'I''ve been tracking this for a year now. Store brands (Kirkland, Great Value, 365) tend to maintain their sizes longer than national brands. My theory: they compete primarily on value, so shrinking the product would undermine their entire selling point. Switch to store brands where you can.',
   'tip', 53, 0, NOW() - INTERVAL '2 days');

  -- 10. Rant — snacks
  INSERT INTO community_posts (id, author_id, title, body, category, likes_count, comments_count, created_at) VALUES
  ('b0000001-0000-0000-0000-000000000010', v_author_id,
   'The "Party Size" bag is now what the regular bag used to be',
   'Doritos "Party Size" is 14.5oz. The regular bag used to be 15oz back in 2015. Let that sink in. They shrank the regular bag, then created a premium-priced "Party Size" that''s still smaller than what we used to get at the regular price. It''s shrinkflation inception.',
   'rant', 74, 2, NOW() - INTERVAL '1 day');


  -- =========================================================================
  -- COMMENTS (20 comments, some nested replies)
  -- =========================================================================

  -- Post 1: Welcome thread (4 comments, 1 nested)
  INSERT INTO comments (id, post_id, author_id, body, parent_id, created_at) VALUES
  ('c0000001-0000-0000-0000-000000000001',
   'b0000001-0000-0000-0000-000000000001', v_author_id,
   'Hi everyone! I''m from Chicago. Noticed my favorite yogurt (Chobani) went from 6oz to 5.3oz. That''s what brought me here.',
   NULL, NOW() - INTERVAL '13 days'),

  ('c0000001-0000-0000-0000-000000000002',
   'b0000001-0000-0000-0000-000000000001', v_author_id,
   'Austin, TX here. I started noticing it with paper towels and it''s been a rabbit hole ever since.',
   NULL, NOW() - INTERVAL '13 days'),

  ('c0000001-0000-0000-0000-000000000003',
   'b0000001-0000-0000-0000-000000000001', v_author_id,
   'Same with the paper towels! Bounty went from 92 sheets to 66. That''s almost a third less.',
   'c0000001-0000-0000-0000-000000000002',
   NOW() - INTERVAL '12 days'),

  ('c0000001-0000-0000-0000-000000000004',
   'b0000001-0000-0000-0000-000000000001', v_author_id,
   'New York checking in. Ice cream was my red pill moment — Häagen-Dazs went from a proper pint (16oz) to 14oz.',
   NULL, NOW() - INTERVAL '11 days');

  -- Post 2: Unit price tip (3 comments, 1 nested)
  INSERT INTO comments (id, post_id, author_id, body, parent_id, created_at) VALUES
  ('c0000001-0000-0000-0000-000000000005',
   'b0000001-0000-0000-0000-000000000002', v_author_id,
   'This is the single best piece of advice. Once you start reading unit prices, you can''t unsee it.',
   NULL, NOW() - INTERVAL '11 days'),

  ('c0000001-0000-0000-0000-000000000006',
   'b0000001-0000-0000-0000-000000000002', v_author_id,
   'Some stores make the unit price really hard to read. Tiny font, weird placement. Almost like they don''t want you to see it.',
   NULL, NOW() - INTERVAL '10 days'),

  ('c0000001-0000-0000-0000-000000000007',
   'b0000001-0000-0000-0000-000000000002', v_author_id,
   'Aldi is actually pretty good about this — big clear unit price labels. Respect.',
   'c0000001-0000-0000-0000-000000000006',
   NOW() - INTERVAL '10 days');

  -- Post 3: Gatorade rant (3 comments, 1 nested)
  INSERT INTO comments (id, post_id, author_id, body, parent_id, created_at) VALUES
  ('c0000001-0000-0000-0000-000000000008',
   'b0000001-0000-0000-0000-000000000003', v_author_id,
   'And Powerade did the exact same thing. 32oz to 28oz. They all coordinated it.',
   NULL, NOW() - INTERVAL '9 days'),

  ('c0000001-0000-0000-0000-000000000009',
   'b0000001-0000-0000-0000-000000000003', v_author_id,
   'The worst part is the bottle LOOKS the same. They just made the indent at the bottom deeper. Sneaky.',
   NULL, NOW() - INTERVAL '9 days'),

  ('c0000001-0000-0000-0000-000000000010',
   'b0000001-0000-0000-0000-000000000003', v_author_id,
   'That indent trick is so common now. Check your peanut butter jars too — huge dimple on the bottom.',
   'c0000001-0000-0000-0000-000000000009',
   NOW() - INTERVAL '8 days');

  -- Post 4: Cereal question (2 comments)
  INSERT INTO comments (id, post_id, author_id, body, parent_id, created_at) VALUES
  ('c0000001-0000-0000-0000-000000000011',
   'b0000001-0000-0000-0000-000000000004', v_author_id,
   'You''re not crazy. It''s called the "grocery shrink ray" — the box gets narrower while the front face stays the same so it looks identical on the shelf.',
   NULL, NOW() - INTERVAL '8 days'),

  ('c0000001-0000-0000-0000-000000000012',
   'b0000001-0000-0000-0000-000000000004', v_author_id,
   'Cheerios Family Size went from 21oz to 18oz. The box is definitely narrower now.',
   NULL, NOW() - INTERVAL '8 days');

  -- Post 5: Photography tip (2 comments, 1 nested)
  INSERT INTO comments (id, post_id, author_id, body, parent_id, created_at) VALUES
  ('c0000001-0000-0000-0000-000000000013',
   'b0000001-0000-0000-0000-000000000005', v_author_id,
   'Great list! I''d add: take a photo of the receipt too. It helps establish the date and exact price paid.',
   NULL, NOW() - INTERVAL '7 days'),

  ('c0000001-0000-0000-0000-000000000014',
   'b0000001-0000-0000-0000-000000000005', v_author_id,
   'Good call on the receipt. Timestamps make reports way more credible when people verify them.',
   'c0000001-0000-0000-0000-000000000013',
   NOW() - INTERVAL '7 days');

  -- Post 6: Charmin rant (2 comments)
  INSERT INTO comments (id, post_id, author_id, body, parent_id, created_at) VALUES
  ('c0000001-0000-0000-0000-000000000015',
   'b0000001-0000-0000-0000-000000000006', v_author_id,
   'The naming scheme is intentional confusion. No one can compare prices when every brand has different made-up size names.',
   NULL, NOW() - INTERVAL '6 days'),

  ('c0000001-0000-0000-0000-000000000016',
   'b0000001-0000-0000-0000-000000000006', v_author_id,
   'Cottonelle did the same thing. 340 sheets down to 268. The roll looks the same because the cardboard tube is bigger now. Unreal.',
   NULL, NOW() - INTERVAL '5 days');

  -- Post 7: Feature requests (2 comments, 1 nested)
  INSERT INTO comments (id, post_id, author_id, body, parent_id, created_at) VALUES
  ('c0000001-0000-0000-0000-000000000017',
   'b0000001-0000-0000-0000-000000000007', v_author_id,
   'Price alerts would be amazing! I want to know the moment a product I watch gets reported as shrunk.',
   NULL, NOW() - INTERVAL '4 days'),

  ('c0000001-0000-0000-0000-000000000018',
   'b0000001-0000-0000-0000-000000000007', v_author_id,
   'A browser extension for Amazon would be killer. So much shrinkflation happens in online groceries too.',
   'c0000001-0000-0000-0000-000000000017',
   NOW() - INTERVAL '3 days');

  -- Post 10: Party size rant (2 comments)
  INSERT INTO comments (id, post_id, author_id, body, parent_id, created_at) VALUES
  ('c0000001-0000-0000-0000-000000000019',
   'b0000001-0000-0000-0000-000000000010', v_author_id,
   '"Shrinkflation inception" is the perfect way to describe it. They shrank the bag AND invented a fake premium tier.',
   NULL, NOW() - INTERVAL '20 hours'),

  ('c0000001-0000-0000-0000-000000000020',
   'b0000001-0000-0000-0000-000000000010', v_author_id,
   'Don''t forget "Family Size" which is now what "Regular" used to be. They just keep sliding the scale.',
   NULL, NOW() - INTERVAL '12 hours');

END $$;
