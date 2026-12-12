import React from 'react'
import { TouchableOpacity, Text, StyleSheet } from 'react-native'

export default function FAB({ onPress, label = '+' }) {
  return (
    <TouchableOpacity style={styles.fab} onPress={onPress} activeOpacity={0.85}>
      <Text style={styles.txt}>{label}</Text>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  fab: { 
    position: 'absolute', right: 20, bottom: 112, // yuzen alt menunun ustunde 
    backgroundColor: '#E4572E', width: 56, height: 56, borderRadius: 28, 
    alignItems: 'center', justifyContent: 'center', 
    shadowColor: '#1C1C1E', shadowOffset: {width: 0, height: 6}, 
    shadowOpacity: 0.08, shadowRadius: 10,
    elevation: 8,
  },
  txt: { color: '#FFFFFF', fontSize: 28, fontWeight: '800', marginTop: -2 }
})
