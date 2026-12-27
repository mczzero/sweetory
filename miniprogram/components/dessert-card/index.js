Component({
  properties: {
    item: {
      type: Object,
      value: {},
    },
  },

  methods: {
    onTapCard() {
      const item = this.data.item
      if (!item || !item.id) return
      wx.navigateTo({ url: '/pages/detail/detail?id=' + item.id })
    },

    onAdd() {
      const item = this.data.item
      if (!item || !item.id) return
      this.triggerEvent('add', { id: item.id })
    },
  },
})
