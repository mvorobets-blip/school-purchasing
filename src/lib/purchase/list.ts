// Рядок списку заявок («My requests», «Department requests») — ті колонки, які списки вибирають з purchase_requests.
export type ListRequest = {
  id: string;
  number: number;
  department_id: string;
  purchase_type: string;
  status: string;
  created_at: string;
};
