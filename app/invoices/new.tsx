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
import { router, Stack } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { dollarsToCents, calculateInvoiceTotals, formatCurrency } from '@/lib/money';
import { Client } from '@/types/database';

interface LineItem {
    description: string;
    rateText: string;  // Raw text input
    qtyText: string;   // Raw text input
}

export default function NewInvoiceScreen() {
    const { user } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const [clients, setClients] = useState<Client[]>([]);
    const [showClientPicker, setShowClientPicker] = useState(false);
    const [clientSearch, setClientSearch] = useState('');

    // Form state
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [invoiceNumber, setInvoiceNumber] = useState('INV0001');
    const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
    const [dueTerms, setDueTerms] = useState('On Receipt');
    const [notes, setNotes] = useState('');
    const [items, setItems] = useState<LineItem[]>([
        { description: '', rateText: '', qtyText: '1' },
    ]);

    useEffect(() => {
        fetchClients();
        getNextInvoiceNumber();
    }, []);

    const fetchClients = async () => {
        if (!user) return;
        const { data } = await supabase
            .from('clients')
            .select('*')
            .eq('user_id', user.id)
            .order('name');
        setClients((data as Client[]) || []);
    };

    const getNextInvoiceNumber = async () => {
        if (!user) return;
        const { data } = await supabase
            .from('invoices')
            .select('invoice_number')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

        if (data?.invoice_number) {
            const match = data.invoice_number.match(/(\d+)$/);
            if (match) {
                const num = parseInt(match[1], 10) + 1;
                const prefix = data.invoice_number.replace(/\d+$/, '');
                setInvoiceNumber(`${prefix}${num.toString().padStart(match[1].length, '0')}`);
            }
        }
    };

    const updateItem = (index: number, field: keyof LineItem, value: string) => {
        const newItems = [...items];
        newItems[index] = { ...newItems[index], [field]: value };
        setItems(newItems);
    };

    const addItem = () => {
        setItems([...items, { description: '', rateText: '', qtyText: '1' }]);
    };

    const removeItem = (index: number) => {
        if (items.length > 1) {
            setItems(items.filter((_, i) => i !== index));
        }
    };

    // Convert text inputs to cents for calculation
    const getItemsForCalculation = () => {
        return items.map(item => ({
            rate_cents: dollarsToCents(parseFloat(item.rateText) || 0),
            qty: parseFloat(item.qtyText) || 0,
        }));
    };

    const handleSubmit = async () => {
        if (!selectedClient) {
            Alert.alert('Error', 'Please select a client');
            return;
        }

        const validItems = items.filter((item) => item.description.trim());
        if (validItems.length === 0) {
            Alert.alert('Error', 'Please add at least one line item');
            return;
        }

        setIsLoading(true);

        // Convert to proper format for database
        const dbItems = validItems.map(item => ({
            rate_cents: dollarsToCents(parseFloat(item.rateText) || 0),
            qty: parseFloat(item.qtyText) || 0,
            description: item.description,
        }));

        const totals = calculateInvoiceTotals(dbItems);

        // Insert invoice
        const { data: invoiceData, error: invoiceError } = await supabase
            .from('invoices')
            .insert({
                user_id: user?.id,
                client_id: selectedClient.id,
                invoice_number: invoiceNumber,
                invoice_date: invoiceDate,
                due_terms: dueTerms,
                currency: 'USD',
                notes: notes || null,
                ...totals,
                status: 'draft',
            })
            .select()
            .single();

        if (invoiceError) {
            Alert.alert('Error', invoiceError.message);
            setIsLoading(false);
            return;
        }

        // Insert items
        const itemsToInsert = dbItems.map((item, index) => ({
            invoice_id: invoiceData.id,
            position: index,
            description: item.description,
            rate_cents: item.rate_cents,
            qty: item.qty,
            amount_cents: Math.round(item.rate_cents * item.qty),
        }));

        const { error: itemsError } = await supabase
            .from('invoice_items')
            .insert(itemsToInsert);

        setIsLoading(false);

        if (itemsError) {
            Alert.alert('Error', itemsError.message);
        } else {
            router.replace(`/invoices/${invoiceData.id}`);
        }
    };

    const filteredClients = clients.filter((c) =>
        c.name.toLowerCase().includes(clientSearch.toLowerCase())
    );

    const totals = calculateInvoiceTotals(getItemsForCalculation());

    return (
        <>
            <Stack.Screen
                options={{
                    headerShown: true,
                    title: 'New Invoice',
                    headerStyle: { backgroundColor: '#fff' },
                    headerTintColor: '#111827',
                    headerLeft: () => (
                        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                            <Text style={styles.backButtonText}>← Back</Text>
                        </TouchableOpacity>
                    ),
                }}
            />
            <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
                {/* Client Selection */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Client</Text>
                    <TouchableOpacity
                        style={styles.clientSelector}
                        onPress={() => setShowClientPicker(true)}
                    >
                        <Text style={selectedClient ? styles.clientSelected : styles.clientPlaceholder}>
                            {selectedClient?.name || 'Select a client'}
                        </Text>
                    </TouchableOpacity>

                    {showClientPicker && (
                        <View style={styles.clientPicker}>
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Search or type new client name..."
                                value={clientSearch}
                                onChangeText={setClientSearch}
                            />
                            {clientSearch.trim() && !filteredClients.some(c =>
                                c.name.toLowerCase() === clientSearch.toLowerCase()
                            ) && (
                                    <TouchableOpacity
                                        style={[styles.clientOption, styles.createClientOption]}
                                        onPress={async () => {
                                            const { data, error } = await supabase
                                                .from('clients')
                                                .insert({
                                                    user_id: user?.id,
                                                    name: clientSearch.trim(),
                                                })
                                                .select()
                                                .single();

                                            if (error) {
                                                Alert.alert('Error', error.message);
                                            } else {
                                                setSelectedClient(data as Client);
                                                setShowClientPicker(false);
                                                setClientSearch('');
                                                fetchClients();
                                            }
                                        }}
                                    >
                                        <Text style={styles.createClientText}>
                                            + Create "{clientSearch.trim()}"
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            {filteredClients.map((client) => (
                                <TouchableOpacity
                                    key={client.id}
                                    style={styles.clientOption}
                                    onPress={() => {
                                        setSelectedClient(client);
                                        setShowClientPicker(false);
                                        setClientSearch('');
                                    }}
                                >
                                    <Text style={styles.clientOptionText}>{client.name}</Text>
                                </TouchableOpacity>
                            ))}
                            {filteredClients.length === 0 && !clientSearch.trim() && (
                                <View style={styles.emptyClients}>
                                    <Text style={styles.emptyClientsText}>
                                        No clients yet. Type a name to create one.
                                    </Text>
                                </View>
                            )}
                        </View>
                    )}
                </View>

                {/* Invoice Info */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Details</Text>
                    <View style={styles.inputRow}>
                        <View style={styles.inputHalf}>
                            <Text style={styles.label}>Invoice #</Text>
                            <TextInput
                                style={styles.input}
                                value={invoiceNumber}
                                onChangeText={setInvoiceNumber}
                            />
                        </View>
                        <View style={styles.inputHalf}>
                            <Text style={styles.label}>Date</Text>
                            <TextInput
                                style={styles.input}
                                value={invoiceDate}
                                onChangeText={setInvoiceDate}
                                placeholder="YYYY-MM-DD"
                            />
                        </View>
                    </View>
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Due Terms</Text>
                        <TextInput
                            style={styles.input}
                            value={dueTerms}
                            onChangeText={setDueTerms}
                        />
                    </View>
                </View>

                {/* Line Items */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Line Items</Text>
                    {items.map((item, index) => (
                        <View key={index} style={styles.lineItem}>
                            <TextInput
                                style={[styles.input, styles.descInput]}
                                placeholder="Description"
                                value={item.description}
                                onChangeText={(v) => updateItem(index, 'description', v)}
                            />
                            <View style={styles.lineItemRow}>
                                <TextInput
                                    style={[styles.input, styles.rateInput]}
                                    placeholder="Rate ($)"
                                    value={item.rateText}
                                    onChangeText={(v) => updateItem(index, 'rateText', v)}
                                    keyboardType="decimal-pad"
                                />
                                <TextInput
                                    style={[styles.input, styles.qtyInput]}
                                    placeholder="Qty"
                                    value={item.qtyText}
                                    onChangeText={(v) => updateItem(index, 'qtyText', v)}
                                    keyboardType="decimal-pad"
                                />
                                <TouchableOpacity
                                    style={styles.removeButton}
                                    onPress={() => removeItem(index)}
                                >
                                    <Text style={styles.removeButtonText}>✕</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))}
                    <TouchableOpacity style={styles.addButton} onPress={addItem}>
                        <Text style={styles.addButtonText}>+ Add Item</Text>
                    </TouchableOpacity>
                </View>

                {/* Notes */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Notes</Text>
                    <TextInput
                        style={[styles.input, styles.notesInput]}
                        value={notes}
                        onChangeText={setNotes}
                        placeholder="Additional notes..."
                        multiline
                    />
                </View>

                {/* Total */}
                <View style={styles.totalSection}>
                    <Text style={styles.totalLabel}>Total</Text>
                    <Text style={styles.totalAmount}>{formatCurrency(totals.total_cents)}</Text>
                </View>

                {/* Submit */}
                <TouchableOpacity
                    style={[styles.submitButton, isLoading && styles.submitButtonDisabled]}
                    onPress={handleSubmit}
                    disabled={isLoading}
                >
                    {isLoading ? (
                        <ActivityIndicator color="#fff" />
                    ) : (
                        <Text style={styles.submitButtonText}>Create Invoice</Text>
                    )}
                </TouchableOpacity>

                {/* Cancel */}
                <TouchableOpacity
                    style={styles.cancelButton}
                    onPress={() => router.back()}
                >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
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
    backButton: {
        paddingHorizontal: 8,
    },
    backButtonText: {
        color: '#4F46E5',
        fontSize: 16,
    },
    section: {
        backgroundColor: '#fff',
        margin: 16,
        marginBottom: 0,
        padding: 16,
        borderRadius: 12,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#374151',
        marginBottom: 12,
    },
    clientSelector: {
        borderWidth: 1,
        borderColor: '#D1D5DB',
        borderRadius: 8,
        padding: 12,
    },
    clientSelected: {
        fontSize: 16,
        color: '#111827',
    },
    clientPlaceholder: {
        fontSize: 16,
        color: '#9CA3AF',
    },
    clientPicker: {
        marginTop: 8,
        borderWidth: 1,
        borderColor: '#E5E7EB',
        borderRadius: 8,
        maxHeight: 200,
    },
    searchInput: {
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
        fontSize: 14,
    },
    clientOption: {
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    clientOptionText: {
        fontSize: 15,
        color: '#111827',
    },
    createClientOption: {
        backgroundColor: '#EEF2FF',
    },
    createClientText: {
        color: '#4F46E5',
        fontSize: 15,
        fontWeight: '500',
    },
    emptyClients: {
        padding: 16,
        alignItems: 'center',
    },
    emptyClientsText: {
        color: '#6B7280',
        fontSize: 14,
        textAlign: 'center',
    },
    inputRow: {
        flexDirection: 'row',
        gap: 12,
    },
    inputHalf: {
        flex: 1,
    },
    inputGroup: {
        marginTop: 12,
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
    },
    lineItem: {
        marginBottom: 12,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    descInput: {
        marginBottom: 8,
    },
    lineItemRow: {
        flexDirection: 'row',
        gap: 8,
        alignItems: 'center',
    },
    rateInput: {
        flex: 2,
    },
    qtyInput: {
        flex: 1,
    },
    removeButton: {
        padding: 8,
    },
    removeButtonText: {
        color: '#EF4444',
        fontSize: 18,
    },
    addButton: {
        padding: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#D1D5DB',
        borderStyle: 'dashed',
        borderRadius: 8,
    },
    addButtonText: {
        color: '#4F46E5',
        fontSize: 14,
        fontWeight: '500',
    },
    notesInput: {
        height: 80,
        textAlignVertical: 'top',
    },
    totalSection: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#fff',
        margin: 16,
        padding: 16,
        borderRadius: 12,
    },
    totalLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: '#374151',
    },
    totalAmount: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#111827',
    },
    submitButton: {
        backgroundColor: '#4F46E5',
        marginHorizontal: 16,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    submitButtonDisabled: {
        opacity: 0.7,
    },
    submitButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    cancelButton: {
        marginHorizontal: 16,
        marginTop: 12,
        marginBottom: 32,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        backgroundColor: '#F3F4F6',
    },
    cancelButtonText: {
        color: '#374151',
        fontSize: 16,
        fontWeight: '500',
    },
});
