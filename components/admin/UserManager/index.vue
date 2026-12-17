<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { supabase, hasSupabaseConfig } from '../../../lib/supabase';
import type { CmsUser, UserRole } from '../../../types/cms';

const getErrorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

const props = defineProps<{
  currentUserEmail: string | null;
}>();

const emit = defineEmits<{
  (e: 'showToast', message: string, type: 'success' | 'error'): void;
}>();

const users = ref<CmsUser[]>([]);
const loading = ref(true);
const saving = ref(false);

// Modal States
const showAddModal = ref(false);
const showDeleteConfirm = ref(false);
const userToDelete = ref<CmsUser | null>(null);

// Form Fields
const newEmail = ref('');
const newRole = ref<UserRole>('Admin');

const loadUsers = async () => {
  loading.value = true;
  const client = supabase;
  if (!hasSupabaseConfig || !client) {
    // Local fallback/bypass mode
    const localUsers = localStorage.getItem('cms-users');
    if (localUsers) {
      users.value = JSON.parse(localUsers);
    } else {
      // Default mock users
      const defaults: CmsUser[] = [
        { id: '1', email: 'superadmin@example.com', role: 'Super Admin', created_at: new Date().toISOString() },
        { id: '2', email: 'admin@example.com', role: 'Admin', created_at: new Date().toISOString() }
      ];
      localStorage.setItem('cms-users', JSON.stringify(defaults));
      users.value = defaults;
    }
    loading.value = false;
    return;
  }

  try {
    const { data, error } = await client
      .from('cms_users')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    if (data) {
      users.value = data;
    }
  } catch (err: unknown) {
    console.error("Error loading users:", err);
    emit('showToast', `Failed to load users: ${getErrorMessage(err)}`, 'error');
  } finally {
    loading.value = false;
  }
};

const handleAddUser = async () => {
  if (!newEmail.value || !newEmail.value.includes('@')) {
    emit('showToast', 'Please enter a valid email address.', 'error');
    return;
  }

  saving.value = true;
  const client = supabase;

  if (!hasSupabaseConfig || !client) {
    const newUser: CmsUser = {
      id: `user-${Date.now()}`,
      email: newEmail.value.toLowerCase().trim(),
      role: newRole.value,
      created_at: new Date().toISOString()
    };
    users.value = [newUser, ...users.value];
    localStorage.setItem('cms-users', JSON.stringify(users.value));
    emit('showToast', 'User added successfully (Local Storage)', 'success');
    closeAddModal();
    saving.value = false;
    return;
  }

  try {
    const { data, error } = await client
      .from('cms_users')
      .insert({
        email: newEmail.value.toLowerCase().trim(),
        role: newRole.value
      })
      .select()
      .single();

    if (error) throw error;
    if (data) {
      users.value = [data, ...users.value];
      emit('showToast', 'User added successfully to database', 'success');
      closeAddModal();
    }
  } catch (err: unknown) {
    console.error("Error adding user:", err);
    emit('showToast', `Failed to add user: ${getErrorMessage(err)}`, 'error');
  } finally {
    saving.value = false;
  }
};

const handleChangeRole = async (user: CmsUser, targetRole: UserRole) => {
  if (user.email === props.currentUserEmail) {
    emit('showToast', 'You cannot change your own role.', 'error');
    return;
  }

  const client = supabase;
  if (!hasSupabaseConfig || !client) {
    users.value = users.value.map(u => u.id === user.id ? { ...u, role: targetRole } : u);
    localStorage.setItem('cms-users', JSON.stringify(users.value));
    emit('showToast', 'User role updated (Local Storage)', 'success');
    return;
  }

  try {
    const { error } = await client
      .from('cms_users')
      .update({ role: targetRole })
      .eq('id', user.id);

    if (error) throw error;
    users.value = users.value.map(u => u.id === user.id ? { ...u, role: targetRole } : u);
    emit('showToast', 'User role updated successfully', 'success');
  } catch (err: unknown) {
    console.error("Error updating user role:", err);
    emit('showToast', `Failed to update role: ${getErrorMessage(err)}`, 'error');
  }
};

const triggerDeleteConfirm = (user: CmsUser) => {
  if (user.email === props.currentUserEmail) {
    emit('showToast', 'You cannot delete your own account.', 'error');
    return;
  }
  userToDelete.value = user;
  showDeleteConfirm.value = true;
};

const executeDeleteUser = async () => {
  if (!userToDelete.value) return;
  saving.value = true;

  const client = supabase;
  if (!hasSupabaseConfig || !client) {
    users.value = users.value.filter(u => u.id !== userToDelete.value!.id);
    localStorage.setItem('cms-users', JSON.stringify(users.value));
    emit('showToast', 'User deleted (Local Storage)', 'success');
    showDeleteConfirm.value = false;
    userToDelete.value = null;
    saving.value = false;
    return;
  }

  try {
    const { error } = await client
      .from('cms_users')
      .delete()
      .eq('id', userToDelete.value.id);

    if (error) throw error;
    users.value = users.value.filter(u => u.id !== userToDelete.value!.id);
    emit('showToast', 'User deleted successfully', 'success');
  } catch (err: unknown) {
    console.error("Error deleting user:", err);
    emit('showToast', `Failed to delete user: ${getErrorMessage(err)}`, 'error');
  } finally {
    saving.value = false;
    showDeleteConfirm.value = false;
    userToDelete.value = null;
  }
};

const closeAddModal = () => {
  showAddModal.value = false;
  newEmail.value = '';
  newRole.value = 'Admin';
};

const formatDate = (isoString?: string) => {
  if (!isoString) return 'N/A';
  return new Date(isoString).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
};

onMounted(() => {
  loadUsers();
});
</script>

<template>
  <div class="space-y-6">
    <div class="bg-white/[0.02] border border-white/[0.04] p-6 rounded-2xl backdrop-blur-sm">
      <div class="flex items-center justify-between gap-4 mb-6">
        <div>
          <h2 class="text-xs font-bold uppercase tracking-[0.12em] !text-white/30">
            User Roles Management
          </h2>
          <p class="text-[10px] text-white/20 mt-1">
            Grant dashboard permissions by assigning roles.
          </p>
        </div>
        <button
          @click="showAddModal = true"
          class="px-4 py-2 bg-[#af413c]/10 hover:bg-[#af413c]/20 text-[#e8736e] border border-[#af413c]/20 hover:border-[#af413c]/30 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-md shadow-[#af413c]/5 active:scale-95"
        >
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke="currentColor" class="w-3.5 h-3.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0zM3 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 9.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
          </svg>
          <span>Add User</span>
        </button>
      </div>

      <!-- Loading skeleton -->
      <div v-if="loading" class="space-y-3 py-6">
        <div v-for="n in 3" :key="n" class="h-14 bg-white/[0.02] border border-white/[0.04] rounded-xl animate-pulse" />
      </div>

      <!-- Empty State -->
      <div v-else-if="users.length === 0" class="text-center py-12 border border-dashed border-white/[0.04] rounded-xl text-white/20 text-xs">
        No users created yet. Click "Add User" to get started!
      </div>

      <!-- User Roles List -->
      <div v-else class="overflow-x-auto">
        <table class="w-full text-left text-xs border-collapse">
          <thead>
            <tr class="border-b border-white/[0.04] text-white/40 font-bold uppercase tracking-wider">
              <th class="py-3.5 px-4 font-semibold">User Email</th>
              <th class="py-3.5 px-4 font-semibold">Role</th>
              <th class="py-3.5 px-4 font-semibold hidden md:table-cell">Added On</th>
              <th class="py-3.5 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-white/[0.02]">
            <tr v-for="user in users" :key="user.id" class="hover:bg-white/[0.01] transition-all">
              <!-- Email Column -->
              <td class="py-4 px-4 font-medium text-white/80">
                <div class="flex items-center gap-2">
                  <div class="w-7 h-7 rounded-lg bg-white/[0.03] border border-white/5 flex items-center justify-center text-white/30 font-bold font-mono">
                    {{ user.email.substring(0, 1).toUpperCase() }}
                  </div>
                  <span class="truncate max-w-[150px] sm:max-w-xs">{{ user.email }}</span>
                  <span v-if="user.email === currentUserEmail" class="text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded">You</span>
                </div>
              </td>

              <!-- Role Column -->
              <td class="py-4 px-4">
                <div v-if="user.email === currentUserEmail">
                  <span 
                    :class="[
                      'px-2.5 py-1 rounded-lg font-bold text-[10px] uppercase tracking-wider',
                      user.role === 'Super Admin' ? 'bg-[#af413c]/10 text-[#e8736e] border border-[#af413c]/20' : 'bg-slate-500/10 text-slate-400 border border-slate-500/20'
                    ]"
                  >
                    {{ user.role }}
                  </span>
                </div>
                <select
                  v-else
                  :value="user.role"
                  @change="(e) => handleChangeRole(user, (e.target as HTMLSelectElement).value as UserRole)"
                  class="bg-[#1e1d23] border border-white/[0.08] hover:border-white/20 outline-none text-white/70 text-xs px-2.5 py-1 rounded-lg cursor-pointer transition-all"
                >
                  <option value="Super Admin">Super Admin</option>
                  <option value="Admin">Admin</option>
                </select>
              </td>

              <!-- Added On Column -->
              <td class="py-4 px-4 text-white/40 hidden md:table-cell">
                {{ formatDate(user.created_at) }}
              </td>

              <!-- Actions Column -->
              <td class="py-4 px-4 text-right">
                <button
                  @click="triggerDeleteConfirm(user)"
                  :disabled="user.email === currentUserEmail"
                  class="p-1.5 text-rose-400/60 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-all disabled:opacity-30 disabled:pointer-events-none"
                  title="Remove User"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-4 h-4">
                    <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.34 9m-4.72 0-.34-9m9.96-3.243a3.003 3.003 0 0 0-3-2.731H12h-1.682a3.003 3.003 0 0 0-3 2.731M19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H8.25A2.25 2.25 0 0 1 6 18.75V14m12-6.875h-12" />
                  </svg>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Add User Modal Dialog -->
    <Teleport to="body">
      <div v-if="showAddModal" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-[#090a0f]/80 backdrop-blur-sm transition-opacity" @click="closeAddModal" />
        
        <div class="bg-[#1e1d23] border border-white/[0.04] rounded-2xl w-full max-w-md p-6 shadow-2xl relative z-10 animate-fadeIn space-y-5">
          <div class="flex justify-between items-center pb-3 border-b border-white/[0.04]">
            <h3 class="text-xs font-bold uppercase tracking-wider text-white/80">Add New CMS User</h3>
            <button @click="closeAddModal" class="text-white/40 hover:text-white transition-all">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2.5" stroke="currentColor" class="w-4 h-4">
                <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div class="space-y-4">
            <div>
              <label class="block text-[10px] font-bold uppercase tracking-wider text-white/25 mb-1.5" for="new-user-email">User Email</label>
              <input
                id="new-user-email"
                type="email"
                v-model="newEmail"
                class="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] focus:border-[#af413c]/50 rounded-xl outline-none text-white/80 text-sm transition-all"
                placeholder="name@example.com"
              />
            </div>

            <div>
              <label class="block text-[10px] font-bold uppercase tracking-wider text-white/25 mb-1.5" for="new-user-role">Dashboard Role</label>
              <select
                id="new-user-role"
                v-model="newRole"
                class="w-full px-4 py-2.5 bg-white/[0.03] border border-white/[0.06] focus:border-[#af413c]/50 rounded-xl outline-none text-white/80 text-sm transition-all"
              >
                <option value="Admin">Admin (Full Access except User Roles)</option>
                <option value="Super Admin">Super Admin (Full Access to everything)</option>
              </select>
            </div>
          </div>

          <div class="flex items-center justify-end gap-3 pt-3 border-t border-white/[0.04]">
            <button
              @click="closeAddModal"
              class="px-4 py-2 bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] text-white/70 hover:text-white text-xs font-semibold rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              @click="handleAddUser"
              :disabled="saving"
              class="px-4 py-2 bg-[#af413c] hover:bg-[#c94a44] text-white text-xs font-semibold rounded-xl shadow-lg shadow-[#af413c]/20 transition-all min-w-[80px]"
            >
              {{ saving ? 'Saving...' : 'Add User' }}
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- Delete Confirmation Modal -->
    <Teleport to="body">
      <div v-if="showDeleteConfirm" class="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div class="fixed inset-0 bg-[#090a0f]/80 backdrop-blur-sm" @click="showDeleteConfirm = false" />
        
        <div class="bg-[#1e1d23] border border-white/[0.04] rounded-2xl w-full max-w-sm p-6 shadow-2xl relative z-10 animate-fadeIn text-center">
          <div class="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto mb-4">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="2" stroke="currentColor" class="w-6 h-6">
              <path stroke-linecap="round" stroke-linejoin="round" d="m14.74 9-.34 9m-4.72 0-.34-9m9.96-3.243a3.003 3.003 0 0 0-3-2.731H12h-1.682a3.003 3.003 0 0 0-3 2.731M19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H8.25A2.25 2.25 0 0 1 6 18.75V14m12-6.875h-12" />
            </svg>
          </div>
          <h3 class="text-base font-bold text-white mb-2">Remove Dashboard User?</h3>
          <p class="text-xs text-white/40 mb-6 px-2 leading-relaxed">
            Are you sure you want to remove <span class="text-white/60 font-semibold">{{ userToDelete?.email }}</span>? They will lose access to the administration panel.
          </p>
          <div class="flex items-center justify-center gap-3">
            <button
              @click="showDeleteConfirm = false"
              class="px-4 py-2 bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] text-white/70 hover:text-white text-xs font-semibold rounded-xl transition-all min-w-[80px]"
            >
              Cancel
            </button>
            <button
              @click="executeDeleteUser"
              :disabled="saving"
              class="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-rose-600/20 transition-all min-w-[80px]"
            >
              Remove
            </button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
