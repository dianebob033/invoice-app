import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TextInput,
    TouchableOpacity,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Client } from '@/types/database';

export default function ClientDetailScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { user } = useAuth();
    const [client, setClient] = useState<Client | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    // Form state
    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        address_line1: '',
        address_line2: '',
        city: '',
        state: '',
        zip: '',
        notes: '',
    });

    useEffect(() => {
        fetchClient();
    }, [id]);

    const fetchClient = async () => {
        if (!id || !user) return;

        const { data, error } = await supabase
            .from('clients')
            .select('*')
            .eq('id', id)
            .eq('user_id', user.id)
            .single();

        if (error) {
            Alert.alert('Error', 'Client not found');
            router.back();
        } else {
            setClient(data as Client);
            setForm({
                name: data.name || '',
                email: data.email || '',
                phone: data.phone || '',
                address_line1: data.address_line1 || '',
                address_line2: data.address_line2 || '',
                city: data.city || '',
                state: data.state || '',
                zip: data.zip || '',
                notes: data.notes || '',
            });
        }
        setIsLoading(false);
    };

    const handleSave = async () => {
        if (!form.name.trim()) {
            Alert.alert('Error', 'Name is required');
            return;
        }

        setIsSaving(true);
        const { error } = await supabase
            .from('clients')
            .update({
                name: form.name,
                email: form.email || null,
                phone: form.phone || null,
                address_line1: form.address_line1 || null,
                address_line2: form.address_line2 || null,
                city: form.city || null,
                state: form.state || null,
                zip: form.zip || null,
                notes: form.notes || null,
            })
            .eq('id', id);

        setIsSaving(false);

        if (error) {
            Alert.alert('Error', error.message);
        } else {
            setIsEditing(false);
            fetchClient();
            Alert.alert('Success', 'Client updated');
        }
    };

    const handleDelete = () => {
        Alert.alert(
            'Delete Client',
            'Are you sure you want to delete this client? This action cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        const { error } = await supabase.from('clients').delete().eq('id', id);
                        if (error) {
                            Alert.alert('Error', error.message);
                        } else {
                            router.back();
                        }
                    },
                },
            ]
        );
    };

    if (isLoading) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator size="large" color="#4F46E5" />
            </View>
        );
    }

    if (!client) {
        return null;
    }

    return (
        <>
            <Stack.Screen
                options={{
                    headerShown: true,
                    title: client.name,
                    headerStyle: { backgroundColor: '#fff' },
                    headerTintColor: '#111827',
                    headerRight: () => (
                        <TouchableOpacity onPress={() => setIsEditing(!isEditing)}>
                            <Text style={styles.editButton}>{isEditing ? 'Cancel' : 'Edit'}</Text>
                        </TouchableOpacity>
                    ),
                }}
            />
            <ScrollView style={styles.container}>
                {/* Avatar */}
                <View style={styles.avatarSection}>
                    <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                            {client.name.charAt(0).toUpperCase()}
                        </Text>
                    </View>
                    <Text style={styles.clientName}>{client.name}</Text>
                </View>

                {/* Form */}
                <View style={styles.section}>
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Name</Text>
                        <TextInput
                            style={[styles.input, !isEditing && styles.inputDisabled]}
                            value={form.name}
                            onChangeText={(v) => setForm({ ...form, name: v })}
                            editable={isEditing}
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Email</Text>
                        <TextInput
                            style={[styles.input, !isEditing && styles.inputDisabled]}
                            value={form.email}
                            onChangeText={(v) => setForm({ ...form, email: v })}
                            editable={isEditing}
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Phone</Text>
                        <TextInput
                            style={[styles.input, !isEditing && styles.inputDisabled]}
                            value={form.phone}
                            onChangeText={(v) => setForm({ ...form, phone: v })}
                            editable={isEditing}
                            keyboardType="phone-pad"
                        />
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionHeader}>Address</Text>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Street</Text>
                        <TextInput
                            style={[styles.input, !isEditing && styles.inputDisabled]}
                            value={form.address_line1}
                            onChangeText={(v) => setForm({ ...form, address_line1: v })}
                            editable={isEditing}
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Apt/Suite</Text>
                        <TextInput
                            style={[styles.input, !isEditing && styles.inputDisabled]}
                            value={form.address_line2}
                            onChangeText={(v) => setForm({ ...form, address_line2: v })}
                            editable={isEditing}
                        />
                    </View>

                    <View style={styles.inputRow}>
                        <View style={styles.inputFlex}>
                            <Text style={styles.label}>City</Text>
                            <TextInput
                                style={[styles.input, !isEditing && styles.inputDisabled]}
                                value={form.city}
                                onChangeText={(v) => setForm({ ...form, city: v })}
                                editable={isEditing}
                            />
                        </View>
                        <View style={styles.inputSmall}>
                            <Text style={styles.label}>State</Text>
                            <TextInput
                                style={[styles.input, !isEditing && styles.inputDisabled]}
                                value={form.state}
                                onChangeText={(v) => setForm({ ...form, state: v })}
                                editable={isEditing}
                            />
                        </View>
                        <View style={styles.inputSmall}>
                            <Text style={styles.label}>ZIP</Text>
                            <TextInput
                                style={[styles.input, !isEditing && styles.inputDisabled]}
                                value={form.zip}
                                onChangeText={(v) => setForm({ ...form, zip: v })}
                                editable={isEditing}
                            />
                        </View>
                    </View>
                </View>

                <View style={styles.section}>
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Notes</Text>
                        <TextInput
                            style={[styles.input, styles.notesInput, !isEditing && styles.inputDisabled]}
                            value={form.notes}
                            onChangeText={(v) => setForm({ ...form, notes: v })}
                            editable={isEditing}
                            multiline
                        />
                    </View>
                </View>

                {isEditing && (
                    <TouchableOpacity
                        style={[styles.saveButton, isSaving && styles.saveButtonDisabled]}
                        onPress={handleSave}
                        disabled={isSaving}
                    >
                        {isSaving ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.saveButtonText}>Save Changes</Text>
                        )}
                    </TouchableOpacity>
                )}

                <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
                    <Text style={styles.deleteButtonText}>Delete Client</Text>
                </TouchableOpacity>
            </ScrollView>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F9FAFB',
    },
    loading: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#F9FAFB',
    },
    editButton: {
        color: '#4F46E5',
        fontSize: 16,
        fontWeight: '500',
        marginRight: 8,
    },
    avatarSection: {
        alignItems: 'center',
        padding: 24,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    avatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: '#4F46E5',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    avatarText: {
        color: '#fff',
        fontSize: 32,
        fontWeight: '600',
    },
    clientName: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#111827',
    },
    section: {
        backgroundColor: '#fff',
        margin: 16,
        marginBottom: 0,
        padding: 16,
        borderRadius: 12,
    },
    sectionHeader: {
        fontSize: 14,
        fontWeight: '600',
        color: '#374151',
        marginBottom: 12,
    },
    inputGroup: {
        marginBottom: 16,
    },
    inputRow: {
        flexDirection: 'row',
        gap: 12,
    },
    inputFlex: {
        flex: 2,
    },
    inputSmall: {
        flex: 1,
    },
    label: {
        fontSize: 13,
        fontWeight: '500',
        color: '#6B7280',
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderColor: '#D1D5DB',
        borderRadius: 8,
        padding: 12,
        fontSize: 15,
        backgroundColor: '#fff',
    },
    inputDisabled: {
        backgroundColor: '#F9FAFB',
        color: '#374151',
    },
    notesInput: {
        height: 80,
        textAlignVertical: 'top',
    },
    saveButton: {
        backgroundColor: '#4F46E5',
        margin: 16,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    saveButtonDisabled: {
        opacity: 0.7,
    },
    saveButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    deleteButton: {
        margin: 16,
        marginTop: 0,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#FCA5A5',
        backgroundColor: '#FEF2F2',
    },
    deleteButtonText: {
        color: '#DC2626',
        fontSize: 16,
        fontWeight: '500',
    },
});
