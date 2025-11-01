# UI Integration Checklist

This checklist guides you through connecting existing UI components to the new React Query hooks.

## Priority Order

Complete in this order for fastest user-visible results:

1. ✅ Authentication (Already working with useAuth)
2. Dashboard Overview
3. Leads Management
4. Schedule/Calendar
5. Settings
6. Analytics
7. Billing

---

## 1. Authentication ✅ COMPLETE

**Status**: Already integrated with `useAuth` hook

**Files**:
- `/src/app/login/page.tsx` - Uses `useAuth().login`
- `/src/hooks/useAuth.ts` - Already implemented

**Verification**:
- [ ] User can login
- [ ] Token is stored
- [ ] Redirect to dashboard works
- [ ] Logout clears session

---

## 2. Dashboard Page

**File**: `/src/app/dashboard/page.tsx`

**Current State**: Uses `useDashboard` from old hooks

**Migration Steps**:

### Update Imports
```typescript
// OLD
import { useLeads, useAppointments, useAnalytics } from '@/hooks/useDashboard';

// NEW
import { useDashboardAnalytics } from '@/hooks/useAnalytics';
import { useLeads } from '@/hooks/useLeads';
import { useAppointments } from '@/hooks/useAppointments';
```

### Update Data Fetching
```typescript
// OLD
const { data: analytics } = useAnalytics({
  startDate: dateRange.start,
  endDate: dateRange.end
});

// NEW
const { data: analytics, isLoading: analyticsLoading } = useDashboardAnalytics({
  startDate: dateRange.start,
  endDate: dateRange.end
});
```

### Update KPI Cards
```typescript
// The analytics data structure should match:
<KPICard
  title="Impressions"
  value={analytics?.kpis.impressions || 0}
  change={/* calculate from previous period */}
  loading={analyticsLoading}
/>
```

**Checklist**:
- [ ] Import new hooks
- [ ] Update analytics data fetching
- [ ] Update leads data fetching
- [ ] Update appointments data fetching
- [ ] Add loading states to KPI cards
- [ ] Add error handling
- [ ] Test date range filter
- [ ] Verify charts display correctly

---

## 3. Leads Page

**File**: `/src/app/dashboard/leads/page.tsx`

**Current State**: Uses old dashboard service

**Migration Steps**:

### Update Imports
```typescript
import {
  useLeads,
  useUpdateLeadStatus,
  useLeadNotes,
  useAddLeadNote,
  useDisputeLead
} from '@/hooks/useLeads';
```

### Update Data Fetching
```typescript
const [statusFilter, setStatusFilter] = useState<string | undefined>();

const { data: leadsData, isLoading, error } = useLeads({
  status: statusFilter,
  page: currentPage,
  limit: 20
});

const leads = leadsData?.data || [];
```

### Update Status Changes (Drag & Drop)
```typescript
const updateStatus = useUpdateLeadStatus();

const handleDragEnd = (result: DropResult) => {
  // ... drag logic
  updateStatus.mutate({
    id: leadId,
    status: newStatus
  });
  // Optimistic update handles UI automatically!
};
```

### Update Lead Detail Panel
```typescript
const { data: notes, isLoading: notesLoading } = useLeadNotes(selectedLeadId);
const addNote = useAddLeadNote();

const handleAddNote = (note: string) => {
  addNote.mutate({ id: selectedLeadId, note });
};
```

### Update Dispute
```typescript
const disputeLead = useDisputeLead();

const handleDispute = (leadId: string, reason: string) => {
  disputeLead.mutate({ id: leadId, reason });
};
```

**Checklist**:
- [ ] Import new hooks
- [ ] Update leads list fetching
- [ ] Connect drag & drop to updateStatus mutation
- [ ] Add loading skeleton for kanban board
- [ ] Connect notes panel to useLeadNotes
- [ ] Connect add note form to useAddLeadNote
- [ ] Connect dispute button to useDisputeLead
- [ ] Test status filter
- [ ] Test pagination
- [ ] Verify optimistic updates work
- [ ] Test error handling

---

## 4. Schedule/Calendar Page

**File**: `/src/app/dashboard/schedule/page.tsx`

**Current State**: Uses old dashboard service

**Migration Steps**:

### Update Imports
```typescript
import {
  useAppointments,
  useAppointment,
  useUpdateAppointment,
  useConfirmAppointment,
  useCancelAppointment,
  useAssignTechnician,
  useSendNotification
} from '@/hooks/useAppointments';
```

### Update Calendar Data
```typescript
const [dateRange, setDateRange] = useState({
  start: startOfWeek(new Date()).toISOString(),
  end: endOfWeek(new Date()).toISOString()
});

const { data: appointments, isLoading } = useAppointments({
  startDate: dateRange.start,
  endDate: dateRange.end
});

// Transform for calendar component
const calendarEvents = appointments?.map(apt => ({
  id: apt.id,
  title: `${apt.visitType} - ${apt.lead?.userName}`,
  start: new Date(apt.startTime),
  end: new Date(apt.endTime),
  resource: apt
})) || [];
```

### Update Appointment Actions
```typescript
const confirmAppointment = useConfirmAppointment();
const cancelAppointment = useCancelAppointment();
const assignTech = useAssignTechnician();
const sendNotification = useSendNotification();

const handleConfirm = (appointmentId: string) => {
  confirmAppointment.mutate(appointmentId);
};

const handleCancel = (appointmentId: string, reason: string) => {
  cancelAppointment.mutate({ id: appointmentId, reason });
};

const handleAssignTech = (appointmentId: string, techId: string) => {
  assignTech.mutate({ id: appointmentId, techId });
};

const handleOnMyWay = (appointmentId: string) => {
  sendNotification.mutate({
    id: appointmentId,
    type: 'on_my_way'
  });
};
```

### Update Appointment Detail Modal
```typescript
const { data: appointment, isLoading: detailLoading } = useAppointment(selectedId);

// Display appointment details
{appointment && (
  <Modal>
    <AppointmentDetails
      appointment={appointment}
      onConfirm={() => handleConfirm(appointment.id)}
      onCancel={(reason) => handleCancel(appointment.id, reason)}
      onAssignTech={(techId) => handleAssignTech(appointment.id, techId)}
      onSendNotification={() => handleOnMyWay(appointment.id)}
    />
  </Modal>
)}
```

**Checklist**:
- [ ] Import new hooks
- [ ] Update appointments fetching with date range
- [ ] Transform data for calendar component
- [ ] Connect confirm button
- [ ] Connect cancel button with reason input
- [ ] Connect assign technician dropdown
- [ ] Connect "On My Way" button
- [ ] Add loading state for calendar
- [ ] Test date range navigation
- [ ] Test appointment detail modal
- [ ] Verify SMS notifications work
- [ ] Test drag-to-reschedule (if implemented)

---

## 5. Settings Page

**File**: `/src/app/dashboard/settings/page.tsx`

**Current State**: Uses old dashboard service

**Migration Steps**:

### Update Imports
```typescript
import {
  useCurrentUser,
  useUpdateProfile,
  useChangePassword,
  useSetup2FA,
  useVerify2FA,
  usePreferences,
  useUpdatePreferences
} from '@/hooks/useUsers';

import {
  useProvider,
  useUpdateProvider,
  useProviderDocuments,
  useUploadDocument,
  useUpdateTerritories
} from '@/hooks/useProviders';
```

### Profile Tab
```typescript
const { data: user } = useCurrentUser();
const updateProfile = useUpdateProfile();
const changePassword = useChangePassword();

const handleProfileSubmit = (data: { email: string; name: string }) => {
  updateProfile.mutate(data);
};

const handlePasswordChange = (data: { currentPassword: string; newPassword: string }) => {
  changePassword.mutate(data);
};
```

### Company Info Tab
```typescript
const { data: provider } = useProvider(user?.providerOrgId);
const updateProvider = useUpdateProvider();

const handleCompanyUpdate = (data: Partial<ProviderOrg>) => {
  updateProvider.mutate({ id: user.providerOrgId, data });
};
```

### Territories Tab
```typescript
const { data: territories } = useProviderTerritories(user?.providerOrgId);
const updateTerritories = useUpdateTerritories();

const handleTerritoryUpdate = (selectedTerritories: string[]) => {
  updateTerritories.mutate({
    id: user.providerOrgId,
    territories: selectedTerritories
  });
};
```

### Documents Tab
```typescript
const { data: documents } = useProviderDocuments(user?.providerOrgId);
const uploadDocument = useUploadDocument();

const handleFileUpload = (file: File, type: 'license' | 'insurance') => {
  uploadDocument.mutate({
    id: user.providerOrgId,
    file,
    type
  });
};
```

### Notifications Tab
```typescript
const { data: preferences } = usePreferences();
const updatePreferences = useUpdatePreferences();

const handlePreferencesUpdate = (data: PreferencesData) => {
  updatePreferences.mutate(data);
};
```

### 2FA Tab
```typescript
const setup2FA = useSetup2FA();
const verify2FA = useVerify2FA();
const [qrCode, setQrCode] = useState<string | null>(null);

const handleSetup2FA = async () => {
  const result = await setup2FA.mutateAsync();
  setQrCode(result.data.qrCode);
};

const handleVerify2FA = (token: string) => {
  verify2FA.mutate(token);
};
```

**Checklist**:
- [ ] Import all user and provider hooks
- [ ] Connect profile form
- [ ] Connect password change form
- [ ] Connect company info form
- [ ] Connect territories selector
- [ ] Connect document upload
- [ ] Connect notification preferences
- [ ] Connect 2FA setup flow
- [ ] Add loading states to all forms
- [ ] Add validation errors display
- [ ] Test form submissions
- [ ] Test file uploads
- [ ] Test 2FA QR code display

---

## 6. Analytics Page

**File**: `/src/app/dashboard/analytics/page.tsx`

**Current State**: Uses old dashboard service

**Migration Steps**:

### Update Imports
```typescript
import {
  useDashboardAnalytics,
  useLeadAnalytics,
  useRevenueAnalytics,
  usePerformanceMetrics
} from '@/hooks/useAnalytics';
```

### Update Data Fetching
```typescript
const [dateRange, setDateRange] = useState({
  startDate: startOfMonth(new Date()).toISOString(),
  endDate: new Date().toISOString()
});

const { data: dashboardData } = useDashboardAnalytics(dateRange);
const { data: leadData } = useLeadAnalytics(dateRange);
const { data: revenueData } = useRevenueAnalytics(dateRange);
const { data: performanceData } = usePerformanceMetrics(dateRange);
```

### Update Charts
```typescript
// Time series chart
<LineChart
  data={dashboardData?.impressionsOverTime || []}
  xKey="date"
  yKey="value"
/>

// Revenue chart
<AreaChart
  data={revenueData?.revenueOverTime || []}
  xKey="date"
  yKey="revenue"
/>

// Category breakdown
<PieChart
  data={dashboardData?.categoryBreakdown || []}
  dataKey="count"
  nameKey="category"
/>
```

### Export Functionality
```typescript
import { analyticsApi } from '@/services';

const handleExport = async (format: 'csv' | 'xlsx') => {
  const blob = await analyticsApi.export({ ...dateRange, format });

  // Download file
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `analytics-${Date.now()}.${format}`;
  a.click();
};
```

**Checklist**:
- [ ] Import analytics hooks
- [ ] Update dashboard metrics
- [ ] Update lead analytics
- [ ] Update revenue analytics
- [ ] Update performance metrics
- [ ] Connect date range picker
- [ ] Update all charts with real data
- [ ] Implement export functionality
- [ ] Add loading skeletons
- [ ] Test date filtering
- [ ] Test export CSV
- [ ] Test export XLSX

---

## 7. Billing Page

**File**: `/src/app/dashboard/billing/page.tsx`

**Current State**: Uses old dashboard service

**Migration Steps**:

### Update Imports
```typescript
import {
  useInvoices,
  useInvoice,
  usePaymentMethods,
  useAddPaymentMethod,
  useUpdatePaymentMethod,
  useDeletePaymentMethod,
  useCredits,
  useRequestCredit
} from '@/hooks/useBilling';
```

### Invoices Tab
```typescript
const [page, setPage] = useState(1);
const { data: invoicesData, isLoading } = useInvoices({ page, limit: 20 });

const invoices = invoicesData?.data || [];
const totalPages = invoicesData?.totalPages || 1;
```

### Invoice Download
```typescript
import { billingApi } from '@/services';

const handleDownload = async (invoiceId: string) => {
  const blob = await billingApi.downloadInvoice(invoiceId);

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `invoice-${invoiceId}.pdf`;
  a.click();
};
```

### Payment Methods Tab
```typescript
const { data: paymentMethods } = usePaymentMethods();
const addPaymentMethod = useAddPaymentMethod();
const updatePaymentMethod = useUpdatePaymentMethod();
const deletePaymentMethod = useDeletePaymentMethod();

// Stripe integration
const handleAddCard = async (paymentMethodId: string) => {
  addPaymentMethod.mutate(paymentMethodId);
};

const handleSetDefault = (paymentMethodId: string) => {
  updatePaymentMethod.mutate(paymentMethodId);
};

const handleRemove = (paymentMethodId: string) => {
  deletePaymentMethod.mutate(paymentMethodId);
};
```

### Credits/Disputes Tab
```typescript
const { data: credits } = useCredits();
const requestCredit = useRequestCredit();

const handleRequestCredit = (data: {
  leadId: string;
  amount: number;
  reason: string;
}) => {
  requestCredit.mutate(data);
};
```

**Checklist**:
- [ ] Import billing hooks
- [ ] Connect invoices list
- [ ] Implement pagination
- [ ] Connect invoice download
- [ ] Connect payment methods list
- [ ] Integrate Stripe Elements for adding cards
- [ ] Connect set default payment method
- [ ] Connect remove payment method
- [ ] Connect credits list
- [ ] Connect request credit form
- [ ] Add loading states
- [ ] Test invoice download
- [ ] Test payment method CRUD
- [ ] Test credit request submission

---

## General Testing Checklist

After integrating each page:

### Functionality
- [ ] Data loads correctly
- [ ] Loading states display properly
- [ ] Error messages show when API fails
- [ ] Toast notifications appear
- [ ] Forms submit successfully
- [ ] Mutations update cache
- [ ] Optimistic updates work

### Network
- [ ] Check Network tab for correct API calls
- [ ] Verify request headers include auth token
- [ ] Check response format matches expectations
- [ ] Verify no duplicate requests
- [ ] Check request payload

### State Management
- [ ] Cache updates after mutations
- [ ] Related queries invalidated
- [ ] Stale data refetches
- [ ] Loading states clear properly
- [ ] Error states handled

### UI/UX
- [ ] No layout shift during loading
- [ ] Smooth transitions
- [ ] Proper error messages
- [ ] Success feedback clear
- [ ] Loading indicators visible

---

## Quick Testing Commands

### Test Backend
```bash
# Health check
curl http://localhost:3001/api/health

# Test auth
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test123!@#"}'
```

### Browser Console Testing
```javascript
// Check if hooks are working
// Open React DevTools and check component props

// Test API directly
await fetch('http://localhost:3001/api/leads', {
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
  }
}).then(r => r.json()).then(console.log)
```

---

## Common Issues & Solutions

### Issue: "Cannot read property 'data' of undefined"
**Solution**: Add optional chaining and default values
```typescript
const leads = leadsData?.data || [];
```

### Issue: "Query key must be an array"
**Solution**: Check hook implementation, keys should be arrays
```typescript
queryKey: ['leads', params]  // ✓ Correct
queryKey: 'leads'             // ✗ Wrong
```

### Issue: Infinite refetch loop
**Solution**: Check dependencies in query params
```typescript
// Pass stable object
const params = useMemo(() => ({ status }), [status]);
const { data } = useLeads(params);
```

### Issue: Optimistic update not rolling back
**Solution**: Check onError handler in mutation
```typescript
onError: (error, variables, context) => {
  if (context?.previousData) {
    queryClient.setQueryData(queryKey, context.previousData);
  }
}
```

---

## Completion Criteria

For each page, mark complete when:

- ✅ All hooks imported and used correctly
- ✅ Data loads without errors
- ✅ Loading states implemented
- ✅ Error handling works
- ✅ Mutations update UI
- ✅ Toast notifications appear
- ✅ No console errors
- ✅ Network requests verified
- ✅ User can complete all actions

---

## Final Verification

Once all pages are integrated:

1. **Full User Journey Test**:
   - Login
   - View dashboard (metrics load)
   - View leads (kanban works)
   - Update lead status (optimistic update)
   - View schedule (calendar displays)
   - Confirm appointment (action succeeds)
   - Update settings (forms save)
   - View analytics (charts render)
   - View billing (invoices list)
   - Logout

2. **Error Scenarios**:
   - Disconnect network (error messages appear)
   - Invalid form data (validation works)
   - Token expiry (auto-refresh works)
   - 500 error (user-friendly message)

3. **Performance**:
   - Initial page load < 2s
   - No unnecessary re-renders
   - Smooth animations
   - Proper caching (no duplicate requests)

---

**When all items are checked, the UI integration is COMPLETE!** 🎉
