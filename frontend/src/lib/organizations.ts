import { apiRequest } from "./api";

export type RecordOwner = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "ADMIN" | "SALES_REP";
  isActive: boolean;
};

export type Company = {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  ownerId: string;
  owner: RecordOwner;
  createdAt: string;
  updatedAt: string;
};

export type ContactSummary = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  companyId: string | null;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
};

export type Contact = ContactSummary & {
  owner: RecordOwner;
  company: {
    id: string;
    name: string;
    website: string | null;
    industry: string | null;
    ownerId: string;
  } | null;
};

export type RelatedLead = {
  id: string;
  name: string;
  email: string | null;
  status: string;
  priority: string;
  contactId: string | null;
  companyId?: string | null;
  createdAt: string;
};

export type RelatedDeal = {
  id: string;
  title: string;
  stage: string;
  value: string | number;
  contactId: string | null;
  companyId?: string | null;
  createdAt: string;
};

export type CompanyDetail = Company & {
  contacts: ContactSummary[];
  leads: RelatedLead[];
  deals: RelatedDeal[];
};

export type ContactDetail = Contact & {
  leads: RelatedLead[];
  deals: RelatedDeal[];
};

export type PageResult<T> = {
  data: T[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type CompanyPayload = {
  name: string;
  website?: string | null;
  industry?: string | null;
  ownerId?: string;
};

export type ContactPayload = {
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  companyId?: string | null;
  ownerId?: string;
};

function withQuery(path: string, query: URLSearchParams): string {
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}

export function getCompanies(
  query = new URLSearchParams(),
): Promise<PageResult<Company>> {
  return apiRequest<PageResult<Company>>(withQuery("/companies", query));
}

export function getCompany(id: string): Promise<CompanyDetail> {
  return apiRequest<CompanyDetail>(`/companies/${id}`);
}

export function saveCompany(
  payload: CompanyPayload,
  id?: string,
): Promise<Company> {
  return apiRequest<Company>(id ? `/companies/${id}` : "/companies", {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteCompany(id: string): Promise<void> {
  return apiRequest<void>(`/companies/${id}`, { method: "DELETE" });
}

export function getContacts(
  query = new URLSearchParams(),
): Promise<PageResult<Contact>> {
  return apiRequest<PageResult<Contact>>(withQuery("/contacts", query));
}

export function getContact(id: string): Promise<ContactDetail> {
  return apiRequest<ContactDetail>(`/contacts/${id}`);
}

export function saveContact(
  payload: ContactPayload,
  id?: string,
): Promise<Contact> {
  return apiRequest<Contact>(id ? `/contacts/${id}` : "/contacts", {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(payload),
  });
}

export function deleteContact(id: string): Promise<void> {
  return apiRequest<void>(`/contacts/${id}`, { method: "DELETE" });
}
