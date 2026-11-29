import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Category = { id: string; name: string; slug: string; parent_id: string | null; icon: string | null; created_at: string; };
export type Product = { id: string; code: string | null; stock_visible: number | null; name: string; description: string | null; price: number; stock: number; category_id: string | null; subcategory_id: string | null; images: string[]; featured: boolean; on_sale: boolean; has_variants: boolean; weight_kg?: number | null; length_cm?: number | null; width_cm?: number | null; height_cm?: number | null; created_at: string; };
export type ProductVariant = { id: string; product_id: string; group_name: string; label: string; color_hex: string | null; image_url: string | null; stock: number; sort_order: number; created_at: string; };
export type OrderItem = { product_id?: string; name: string; price: number; quantity: number; image?: string; variant?: string; };
export type Order = { id: string; customer_name: string; customer_email: string | null; customer_phone: string | null; status: string; shipping_method: string; address: string | null; city: string | null; notes: string | null; customer_id: string | null; price_tier: 'contado' | 'lista' | 'revendedor' | string; installments: number; total: number; items: OrderItem[]; created_at: string; payment_method: string | null; payment_status: 'pendiente' | 'aprobado' | 'rechazado' | 'en_proceso' | string; mp_preference_id: string | null; mp_payment_id: string | null; receipt_path: string | null; stock_committed_at: string | null; shipping_cost?: number; shipping_service?: 'domicilio' | 'sucursal' | null; };
export type Profile = { id: string; email: string; role: 'admin' | 'empleado' | 'revendedor'; estado: 'pendiente' | 'aprobado' | 'rechazado'; nombre: string | null; negocio: string | null; cuit: string | null; telefono: string | null; created_at: string; };
export type ProductComment = { id: string; product_id: string; author_name: string; rating: number | null; body: string; approved: boolean; created_at: string; };
export type ProductWithRelations = Product & { category?: Category | null; subcategory?: Category | null; };
