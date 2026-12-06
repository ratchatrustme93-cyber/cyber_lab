import html
p='<img src=x onerror=alert(1)>"\''
print(html.escape(p))
print('<a href="/s?q='+html.escape(p,quote=True)+'">')
