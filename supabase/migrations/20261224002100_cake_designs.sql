-- Create cake_designs table for the pre-order cake gallery
CREATE TABLE cake_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('birthday', 'anniversary', 'eggless', 'standard')),
  base_price_per_kg INTEGER NOT NULL CHECK (base_price_per_kg > 0),
  description TEXT,
  image_url TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create index on category for fast filtering
CREATE INDEX cake_designs_category_idx ON cake_designs(category) WHERE is_active = true;
CREATE INDEX cake_designs_active_idx ON cake_designs(is_active);

-- Enable RLS if needed
ALTER TABLE cake_designs ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "cake_designs_read_policy" ON cake_designs
  FOR SELECT
  USING (is_active = true);

-- Insert 50 cake designs (10 per category)

-- Birthday cakes (10 designs)
INSERT INTO cake_designs (name, category, base_price_per_kg, description, image_url) VALUES
('Chocolate Burst', 'birthday', 50000, 'Rich dark chocolate cake with chocolate shavings and ganache', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Strawberry Delight', 'birthday', 55000, 'Fresh strawberry cake with whipped cream and berry toppings', 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?w=400&h=400&fit=crop'),
('Rainbow Layers', 'birthday', 60000, 'Colorful multi-layer cake with vanilla cream and rainbow sprinkles', 'https://images.unsplash.com/photo-1614707267537-b85faf00021b?w=400&h=400&fit=crop'),
('Choco-Vanilla Marble', 'birthday', 50000, 'Marble design with chocolate and vanilla swirls', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Funfetti Dream', 'birthday', 55000, 'Vanilla cake with colorful candy mix and buttercream', 'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=400&h=400&fit=crop'),
('Caramel Crunch', 'birthday', 60000, 'Caramel sponge with crunchy bits and salted caramel drip', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Mint Chocolate', 'birthday', 55000, 'Refreshing mint cake with dark chocolate chunks', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Pistachio Green', 'birthday', 65000, 'Exotic pistachio cake with white chocolate ganache', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Red Velvet Bliss', 'birthday', 60000, 'Classic red velvet with cream cheese frosting', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Coffee Lover', 'birthday', 55000, 'Strong espresso cake with coffee buttercream', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop');

-- Anniversary cakes (10 designs)
INSERT INTO cake_designs (name, category, base_price_per_kg, description, image_url) VALUES
('Rose Garden', 'anniversary', 60000, 'Elegant cake with fresh rose flowers and romantic design', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Golden Elegance', 'anniversary', 65000, 'Luxurious gold-accented cake with edible pearls', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Heart Whispers', 'anniversary', 60000, 'Heart-shaped design with romantic red and white theme', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Love Duet', 'anniversary', 55000, 'Two-tone chocolate and vanilla representing togetherness', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Champagne Celebration', 'anniversary', 70000, 'Bubbly-themed cake with pearl dust and edible flowers', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Forever Together', 'anniversary', 65000, 'Intertwined design symbolizing eternal love', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Diamond Anniversary', 'anniversary', 70000, 'Silver and white cake with diamond-shaped decorations', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Sunset Romance', 'anniversary', 60000, 'Orange and pink ombre design representing romance', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Velvet Promise', 'anniversary', 55000, 'Soft velvet texture with delicate filigree patterns', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Timeless Love', 'anniversary', 60000, 'Classic design with personalized name engraving', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop');

-- Eggless cakes (10 designs)
INSERT INTO cake_designs (name, category, base_price_per_kg, description, image_url) VALUES
('Vegan Delight', 'eggless', 55000, 'Plant-based chocolate cake with vegan frosting', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Egg-Free Bliss', 'eggless', 50000, 'Pure vanilla eggless cake with natural sweetness', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Pure Chocolate', 'eggless', 55000, 'Rich chocolate eggless cake with dairy-free options', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Coconut Heaven', 'eggless', 60000, 'Fresh coconut eggless cake with coconut cream filling', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Almond Joy', 'eggless', 65000, 'Almond-based eggless cake with chocolate coating', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Berry Bliss', 'eggless', 60000, 'Mixed berries eggless cake with fruit compote', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Honey Sweetness', 'eggless', 55000, 'Naturally sweetened honey eggless cake', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Choco-Almond', 'eggless', 60000, 'Chocolate and almond powder eggless cake', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Vanilla Classic', 'eggless', 50000, 'Simple and pure eggless vanilla cake', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Coffee Treat', 'eggless', 55000, 'Aromatic coffee eggless cake with mocha frosting', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop');

-- Standard cakes (10 designs)
INSERT INTO cake_designs (name, category, base_price_per_kg, description, image_url) VALUES
('Classic Vanilla', 'standard', 50000, 'Timeless vanilla cake perfect for any occasion', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Butterscotch Dream', 'standard', 55000, 'Butterscotch sponge with butterscotch cream layers', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Coffee Cake', 'standard', 55000, 'Coffee-flavored cake with coffee buttercream', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Black Forest', 'standard', 65000, 'Classic black forest with cherries and whipped cream', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Lemon Zest', 'standard', 55000, 'Refreshing lemon cake with lemon frosting', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Dark Chocolate', 'standard', 60000, 'Dense and moist dark chocolate cake', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Pineapple Paradise', 'standard', 55000, 'Fresh pineapple cake with pineapple filling', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Walnut Wonder', 'standard', 60000, 'Walnut cake with chocolate walnut frosting', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Fruit Cake', 'standard', 60000, 'Traditional fruit cake with dry fruits and nuts', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop'),
('Honey Cake', 'standard', 55000, 'Sweet honey-infused sponge cake', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&h=400&fit=crop');
