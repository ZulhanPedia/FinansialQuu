import React from 'react';
import {
  ArrowLeftRight,
  Briefcase,
  Car,
  Coffee,
  Coins,
  Gamepad2,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Receipt,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  Utensils,
  Wrench,
} from 'lucide-react';
import { CategoryIconName } from '../types/finance';

export const CATEGORY_ICON_OPTIONS: { name: CategoryIconName; label: string }[] = [
  { name: 'utensils', label: 'Makan' },
  { name: 'car', label: 'Transport' },
  { name: 'shopping-bag', label: 'Belanja' },
  { name: 'receipt', label: 'Tagihan' },
  { name: 'coffee', label: 'Kopi/Jajan' },
  { name: 'heart-pulse', label: 'Kesehatan' },
  { name: 'home', label: 'Hunian' },
  { name: 'smartphone', label: 'Pulsa/Data' },
  { name: 'gamepad', label: 'Hiburan' },
  { name: 'graduation-cap', label: 'Edukasi' },
  { name: 'briefcase', label: 'Gaji/Kerja' },
  { name: 'trending-up', label: 'Investasi' },
  { name: 'coins', label: 'Dana/Bunga' },
  { name: 'gift', label: 'Hadiah' },
  { name: 'wrench', label: 'Perawatan' },
];

export const CategoryIcon: React.FC<{
  name: CategoryIconName | 'transfer';
  className?: string;
}> = ({ name, className = 'w-5 h-5' }) => {
  switch (name) {
    case 'utensils':
      return <Utensils className={className} />;
    case 'car':
      return <Car className={className} />;
    case 'shopping-bag':
      return <ShoppingBag className={className} />;
    case 'receipt':
      return <Receipt className={className} />;
    case 'gamepad':
      return <Gamepad2 className={className} />;
    case 'heart-pulse':
      return <HeartPulse className={className} />;
    case 'graduation-cap':
      return <GraduationCap className={className} />;
    case 'home':
      return <Home className={className} />;
    case 'gift':
      return <Gift className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'trending-up':
      return <TrendingUp className={className} />;
    case 'coins':
      return <Coins className={className} />;
    case 'coffee':
      return <Coffee className={className} />;
    case 'smartphone':
      return <Smartphone className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'transfer':
      return <ArrowLeftRight className={className} />;
    default:
      return <Coins className={className} />;
  }
};
