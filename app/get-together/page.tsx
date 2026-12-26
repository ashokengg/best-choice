import type { Metadata } from 'next';
import GetTogetherPlanner from './GetTogetherPlanner';

export const metadata: Metadata = {
  title: 'Get Together Planner | Lalitha Home Foods',
  description: 'Create a plan group and organize participant details in one place.',
};

export default function GetTogetherPage() {
  return <GetTogetherPlanner />;
}